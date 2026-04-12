<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Document;
use App\Models\Locataire;
use App\Services\CommunicationRecipientService;
use App\Services\EmailNotificationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

class DocumentController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $user = $request->user();

        if ($user->hasRole('prestataire')) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $documents = $this->scopeDocumentsForUser(
            Document::with(['immeuble', 'uploadedByUser']),
            $user
        )->paginate((int) $request->get('per_page', 20));

        $documents->getCollection()->transform(fn (Document $document) => $this->documentPayload($document));

        return response()->json(['success' => true, 'data' => $documents], 200);
    }

    public function store(
        Request $request,
        CommunicationRecipientService $recipients,
        EmailNotificationService $emailNotifications
    )
    {
        $validated = $request->validate([
            'titre'       => 'required|string|max:255',
            'type'        => 'required|string|max:100',
            'description' => 'nullable|string',
            'id_immeuble' => 'required|exists:immeubles,id_immeuble',
            'fichier'     => 'required|file|mimes:pdf,doc,docx,jpg,jpeg,png|max:20480',
        ]);

        if (!$this->syndicCanAccessImmeuble($request->user(), $validated['id_immeuble'])) {
            return $this->syndicForbiddenResponse();
        }

        if ($request->user()->hasRole('comptable') && !$this->isFinanceDocumentType($validated['type'])) {
            return response()->json([
                'success' => false,
                'message' => 'Le comptable ne peut gérer que les documents financiers.',
            ], 403);
        }

        $path = $this->storeDocumentFile($request->file('fichier'));
        Log::info('Stored file path: ' . $path);

        $payload = [
            'titre'       => $validated['titre'],
            'type'        => $validated['type'],
            'description' => $validated['description'] ?? null,
            'id_immeuble' => $validated['id_immeuble'],
            'fichier'     => $path,
            'date_upload' => now()->toDateString(),
        ];

        if (Schema::hasColumn('documents', 'uploaded_by')) {
            $payload['uploaded_by'] = $request->user()->id;
        }

        $document = Document::create($payload)->load(['immeuble', 'uploadedByUser']);

        $emailNotifications->sendSharedDocument(
            $document,
            $recipients->documentRecipients($document)
        );

        return response()->json([
            'success' => true,
            'message' => 'Document ajouté avec succès',
            'data'    => $this->documentPayload($document),
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $user = $request->user();

        if ($user->hasRole('prestataire')) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        if ($user->hasRole('prestataire')) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $document = $this->scopeDocumentsForUser(
            Document::with(['immeuble', 'uploadedByUser']),
            $user
        )->findOrFail($id);

        return response()->json(['success' => true, 'data' => $this->documentPayload($document)], 200);
    }

    public function update(Request $request, string $id)
    {
        $document = $this->scopeManageableDocuments(Document::query(), $request->user())->findOrFail($id);

        $validated = $request->validate([
            'titre'       => 'required|string|max:255',
            'type'        => 'required|string|max:100',
            'description' => 'nullable|string',
            'id_immeuble' => 'required|exists:immeubles,id_immeuble',
            'fichier'     => 'nullable|file|mimes:pdf,doc,docx,jpg,jpeg,png|max:20480',
        ]);

        if (!$this->syndicCanAccessImmeuble($request->user(), $validated['id_immeuble'])) {
            return $this->syndicForbiddenResponse();
        }

        if ($request->user()->hasRole('comptable') && !$this->isFinanceDocumentType($validated['type'])) {
            return response()->json([
                'success' => false,
                'message' => 'Le comptable ne peut gérer que les documents financiers.',
            ], 403);
        }

        if ($request->hasFile('fichier')) {
            if ($currentPath = $this->normalizeDocumentPath($document->fichier)) {
                Storage::disk('public')->delete($currentPath);
            }
            $validated['fichier'] = $this->storeDocumentFile($request->file('fichier'));
        } else {
            unset($validated['fichier']);
        }

        $document->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Document modifié avec succès',
            'data'    => $this->documentPayload($document->load(['immeuble', 'uploadedByUser'])),
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        if (!$request->user()->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $document = $this->scopeManageableDocuments(Document::query(), $request->user())->findOrFail($id);

        if ($documentPath = $this->normalizeDocumentPath($document->fichier)) {
            Storage::disk('public')->delete($documentPath);
        }

        $document->delete();

        return response()->json(['success' => true, 'message' => 'Document supprimé avec succès'], 200);
    }

    public function download(Request $request, string $id)
    {
        $user = $request->user();

        if ($user->hasRole('prestataire')) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $document = $this->scopeDocumentsForUser(
            Document::with(['immeuble', 'uploadedByUser']),
            $user
        )->findOrFail($id);

        $documentPath = $this->normalizeDocumentPath($document->fichier);

        if (!$documentPath || !Storage::disk('public')->exists($documentPath)) {
            return response()->json(['success' => false, 'message' => 'Fichier introuvable'], 404);
        }

        $filePath = Storage::disk('public')->path($documentPath);

        if (!file_exists($filePath)) {
            abort(404);
        }

        return response()->file($filePath, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline',
        ]);
    }

    private function scopeDocumentsForUser($query, $user)
    {
        if ($user->hasRole('admin')) {
            return $query;
        }

        if ($user->hasRole('syndic')) {
            return $this->scopeByImmeubleRelation($query, $user);
        }

        if ($user->hasRole('comptable')) {
            return $query->where(function ($innerQuery) {
                $innerQuery
                    ->where('type', 'like', '%facture%')
                    ->orWhere('type', 'like', '%finan%')
                    ->orWhere('type', 'like', '%paiement%');
            });
        }

        if ($user->hasAnyRole(['proprietaire', 'copropriétaire'])) {
            $immeubleIds = $user->lots()->pluck('id_immeuble')->filter()->unique()->values();
            return $this->scopeResidentDocuments($query, $user, $immeubleIds);
        }

        if ($user->hasRole('locataire')) {
            $locataire = Locataire::where('email', $user->email)->first();
            $immeubleIds = $locataire
                ? $locataire->lots()->pluck('lots.id_immeuble')->filter()->unique()->values()
                : collect();

            return $this->scopeResidentDocuments($query, $user, $immeubleIds);
        }

        return $query->whereRaw('1 = 0');
    }

    private function scopeManageableDocuments($query, $user)
    {
        if ($user->hasRole('admin')) {
            return $query;
        }

        if ($user->hasRole('syndic')) {
            return $this->scopeByImmeubleRelation($query, $user);
        }

        if ($user->hasRole('comptable')) {
            return $query->where(function ($innerQuery) {
                $innerQuery
                    ->where('type', 'like', '%facture%')
                    ->orWhere('type', 'like', '%finan%')
                    ->orWhere('type', 'like', '%paiement%')
                    ->orWhere('type', 'like', '%recu%')
                    ->orWhere('type', 'like', '%reçu%');
            });
        }

        return $query->whereRaw('1 = 0');
    }

    private function scopeResidentDocuments($query, $user, $immeubleIds)
    {
        return $query->where(function ($outerQuery) use ($user, $immeubleIds) {
            // Regular documents scoped to the resident's building(s)
            $outerQuery->where(function ($q) use ($immeubleIds) {
                $q->whereIn('id_immeuble', $immeubleIds->isEmpty() ? [0] : $immeubleIds->all())
                  ->where('type', '!=', 'paiement_recu');
            });

            // Payment receipts owned by this resident — bypass the immeuble gate
            $outerQuery->orWhere(function ($q) use ($user) {
                $q->where('type', 'paiement_recu')
                  ->where(function ($inner) use ($user) {
                      $inner->where('uploaded_by', $user->id)
                            ->orWhereHas('paymentReceipts', function ($paymentQuery) use ($user) {
                                $paymentQuery->where('id_utilisateur', $user->id);
                            });
                  });
            });
        });
    }

    private function isFinanceDocumentType(string $type): bool
    {
        $normalized = strtolower(strtr($type, ['é' => 'e', 'è' => 'e', 'ê' => 'e', 'à' => 'a']));

        return str_contains($normalized, 'facture')
            || str_contains($normalized, 'finan')
            || str_contains($normalized, 'paiement')
            || str_contains($normalized, 'recu');
    }

    private function documentPayload(Document $document): array
    {
        $documentPath = $this->normalizeDocumentPath($document->fichier);
        $size = null;
        if ($documentPath && Storage::disk('public')->exists($documentPath)) {
            $size = Storage::disk('public')->size($documentPath);
        }

        return [
            'id_document'   => $document->id_document,
            'titre'         => $document->titre,
            'type'          => $document->type,
            'description'   => $document->description,
            'date_upload'   => $document->date_upload,
            'created_at'    => $document->created_at,
            'id_immeuble'   => $document->id_immeuble,
            'fichier'       => $documentPath,
            'file_url'      => $documentPath ? Storage::disk('public')->url($documentPath) : null,
            'file_size'     => $size,
            'uploaded_by'   => $document->uploadedByUser?->name,
            'uploaded_by_id'=> $document->uploaded_by ?? null,
            'immeuble'      => $document->immeuble,
        ];
    }

    private function storeDocumentFile($file): string
    {
        return $this->normalizeDocumentPath($file->store('documents', 'public'));
    }

    private function normalizeDocumentPath(?string $path): ?string
    {
        if (!$path) {
            return null;
        }

        $path = str_replace('\\', '/', $path);
        $path = preg_replace('#^storage/#', '', $path);

        return trim($path, '/');
    }
}
