<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Annonce;
use App\Services\CommunicationRecipientService;
use App\Services\EmailNotificationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class AnnonceController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $annonces = Annonce::with(['immeuble', 'auteur'])
            ->where('is_public', true)
            ->orderByRaw('CASE WHEN date_event IS NULL THEN 1 ELSE 0 END')
            ->orderBy('date_event')
            ->orderBy('time_event')
            ->latest('date_publication')
            ->paginate(20);

        return response()->json(['success' => true, 'data' => $annonces], 200);
    }

    public function store(
        Request $request,
        CommunicationRecipientService $recipients,
        EmailNotificationService $emailNotifications
    )
    {
        $validated = $this->validateAnnoncePayload($request);

        if (!$this->syndicCanAccessImmeuble($request->user(), $validated['id_immeuble'])) {
            return $this->syndicForbiddenResponse();
        }

        $validated['id_utilisateur'] = $request->user()->id;

        $annonce = Annonce::create($validated);
        $annonce->load(['immeuble', 'auteur']);

        $emailNotifications->sendAnnonce(
            $annonce,
            $recipients->annonceRecipients($annonce)
        );

        return response()->json([
            'success' => true,
            'message' => 'Annonce publiée avec succès',
            'data' => $annonce,
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $annonce = Annonce::with(['immeuble', 'auteur'])
            ->where('is_public', true)
            ->findOrFail($id);

        return response()->json(['success' => true, 'data' => $annonce], 200);
    }

    public function update(Request $request, string $id)
    {
        $annonce = $this->scopeByImmeubleRelation(
            Annonce::query(),
            $request->user()
        )->findOrFail($id);

        $validated = $this->validateAnnoncePayload($request);

        if (!$this->syndicCanAccessImmeuble($request->user(), $validated['id_immeuble'])) {
            return $this->syndicForbiddenResponse();
        }

        $annonce->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Annonce modifiée avec succès',
            'data' => $annonce->load(['immeuble', 'auteur']),
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        $annonce = $this->scopeByImmeubleRelation(
            Annonce::query(),
            $request->user()
        )->findOrFail($id);

        $annonce->delete();

        return response()->json([
            'success' => true,
            'message' => 'Annonce supprimée avec succès',
        ], 200);
    }

    protected function validateAnnoncePayload(Request $request): array
    {
        $payload = [
            'titre' => $request->input('titre', $request->input('title')),
            'contenu' => $request->input('contenu', $request->input('content')),
            'type' => $request->input('type', 'info'),
            'date_publication' => $request->input('date_publication', now()->toDateString()),
            'date_debut' => $request->input('date_debut'),
            'date_fin' => $request->input('date_fin'),
            'date_event' => $request->input('date_event'),
            'time_event' => $request->input('time_event'),
            'location' => $request->input('location'),
            'is_public' => $request->boolean('is_public', true),
            'id_immeuble' => $request->input('id_immeuble'),
        ];

        $validator = Validator::make($payload, [
            'titre' => 'required|string|max:255',
            'contenu' => 'required|string',
            'type' => 'required|string|in:info,meeting,alert,travaux,coupure,assemblee,autre',
            'date_publication' => 'required|date',
            'date_debut' => 'nullable|date',
            'date_fin' => 'nullable|date|after_or_equal:date_debut',
            'date_event' => 'nullable|date',
            'time_event' => 'nullable|date_format:H:i',
            'location' => 'nullable|string|max:255',
            'is_public' => 'boolean',
            'id_immeuble' => 'required|exists:immeubles,id_immeuble',
        ]);

        $validator->after(function ($validator) use (&$payload) {
            $payload['type'] = $this->normalizeType($payload['type']);

            if ($payload['type'] === 'meeting' && empty($payload['date_event'])) {
                $validator->errors()->add('date_event', 'La date de l\'événement est requise pour une réunion.');
            }
        });

        return $validator->validate();
    }

    protected function normalizeType(?string $type): string
    {
        return match ($type) {
            'assemblee' => 'meeting',
            'coupure' => 'alert',
            'travaux', 'autre', null, '' => 'info',
            default => $type,
        };
    }
}
