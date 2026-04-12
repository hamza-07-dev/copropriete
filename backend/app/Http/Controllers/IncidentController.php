<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Budget;
use App\Models\BudgetItem;
use App\Models\Incident;
use App\Models\Intervention;
use App\Models\Notification as UserNotification;
use App\Models\User;
use App\Services\Billing\BudgetConsumptionService;
use App\Services\CommunicationRecipientService;
use App\Services\EmailNotificationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class IncidentController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $user  = $request->user();
        $query = Incident::with(['utilisateur', 'prestataire', 'lot.immeuble', 'interventions']);

        if ($user->hasAnyRole(['admin', 'comptable'])) {
            // no scope — full visibility (comptable reviews all for validation)
        } elseif ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($query, $user, 'lot.immeuble');
        } elseif ($user->hasRole('prestataire')) {
            $query->where('prestataire_id', $user->id);
        } else {
            $query->where('id_utilisateur', $user->id);
        }

        return response()->json(['success' => true, 'data' => $query->paginate(20)], 200);
    }

    public function store(
        Request $request,
        CommunicationRecipientService $recipients,
        EmailNotificationService $emailNotifications
    )
    {
        $validated = $request->validate([
            'titre'            => 'nullable|string|max:255',
            'description'      => 'required|string',
            'categorie'        => 'required|string|max:100',
            'priorite'         => 'nullable|string|in:urgente,haute,normale,basse',
            'date_signalement' => 'required|date',
            'id_lot'           => 'required|exists:lots,id_lot',
        ]);

        if ($request->user()->hasRole('syndic')) {
            $lotQuery = $this->scopeByImmeubleRelation(\App\Models\Lot::query(), $request->user());

            if (!$lotQuery->where('id_lot', $validated['id_lot'])->exists()) {
                return $this->syndicForbiddenResponse();
            }
        }

        $validated['id_utilisateur'] = $request->user()->id;
        $validated['statut']         = 'signalé';

        $incident = Incident::create($validated);
        $incident->load(['utilisateur', 'lot.immeuble']);

        $emailNotifications->sendIncidentCreatedToResident(
            $incident,
            $recipients->incidentResidentRecipient($incident)
        );

        $adminRecipients = $recipients->incidentAdminReviewRecipients($incident);
        $this->createWorkflowNotifications(
            $adminRecipients,
            'Nouvel incident déclaré',
            ($incident->utilisateur?->name ?: 'Un résident') . ' a déclaré un incident : ' . ($incident->titre ?: 'Incident #' . $incident->id_incident),
            '/incidents/' . $incident->id_incident
        );

        if ($incident->priorite === 'urgente') {
            $emailNotifications->sendUrgentIncident($incident, $recipients->urgentIncidentRecipients($incident));
        } else {
            $emailNotifications->sendSystemNotification(
                $adminRecipients,
                'Nouvel incident déclaré',
                ($incident->utilisateur?->name ?: 'Un résident') . ' a déclaré un incident : ' . ($incident->titre ?: 'Incident #' . $incident->id_incident),
                'incident',
                '/incidents/' . $incident->id_incident
            );
        }

        return response()->json([
            'success' => true,
            'message' => 'Incident déclaré avec succès',
            'data'    => $incident->load(['utilisateur', 'lot']),
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $user     = $request->user();
        $incidentQuery = Incident::with([
            'utilisateur',
            'prestataire',
            'lot.immeuble',
            'interventions.utilisateur',
            'depenses.immeuble',
            'depenses.prestataire',
        ]);

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $user, 'lot.immeuble');
        }

        $incident = $incidentQuery->findOrFail($id);

        $canView = $user->hasAnyRole(['admin', 'syndic', 'comptable'])
            || $incident->id_utilisateur === $user->id
            || (int) $incident->prestataire_id === $user->id;

        if (!$canView) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        return response()->json(['success' => true, 'data' => $incident], 200);
    }

    public function update(Request $request, string $id)
    {
        $user     = $request->user();
        $incidentQuery = Incident::query();

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $user, 'lot.immeuble');
        }

        $incident = $incidentQuery->findOrFail($id);

        if ($user->hasAnyRole(['admin', 'syndic'])) {
            $request->validate([
                'titre'            => 'nullable|string|max:255',
                'description'      => 'required|string',
                'categorie'        => 'required|string|max:100',
                'priorite'         => 'nullable|string|in:urgente,haute,normale,basse',
                'date_signalement' => 'required|date',
                'statut'           => 'required|string|in:signalé,en_cours,en_attente_validation_admin,correction_demandee,résolu',
                'id_lot'           => 'required|exists:lots,id_lot',
            ]);

            if ($user->hasRole('syndic')) {
                $lotQuery = $this->scopeByImmeubleRelation(\App\Models\Lot::query(), $user);

                if (!$lotQuery->where('id_lot', $request->input('id_lot'))->exists()) {
                    return $this->syndicForbiddenResponse();
                }
            }

            $incident->update($request->only([
                'titre', 'description', 'categorie', 'priorite', 'date_signalement', 'statut', 'id_lot',
            ]));

        } elseif ($user->hasRole('prestataire') && (int) $incident->prestataire_id === $user->id) {
            $request->validate([
                'statut' => 'required|string|in:en_cours,en_attente_validation_admin,correction_demandee,résolu',
                'note'   => 'nullable|string',
            ]);

            $incident->update($request->only(['statut', 'note']));

        } elseif ($incident->id_utilisateur === $user->id && $incident->statut === 'signalé') {
            $request->validate([
                'titre'            => 'nullable|string|max:255',
                'description'      => 'required|string',
                'categorie'        => 'required|string|max:100',
                'priorite'         => 'nullable|string|in:urgente,haute,normale,basse',
                'date_signalement' => 'required|date',
                'id_lot'           => 'required|exists:lots,id_lot',
            ]);

            if ($user->hasRole('syndic')) {
                $lotQuery = $this->scopeByImmeubleRelation(\App\Models\Lot::query(), $user);

                if (!$lotQuery->where('id_lot', $request->input('id_lot'))->exists()) {
                    return $this->syndicForbiddenResponse();
                }
            }

            $incident->update($request->only([
                'titre', 'description', 'categorie', 'priorite', 'date_signalement', 'id_lot',
            ]));

        } else {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        return response()->json([
            'success' => true,
            'message' => 'Incident modifié avec succès',
            'data'    => $incident->fresh()->load(['utilisateur', 'prestataire', 'lot.immeuble', 'depenses']),
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        if (!$request->user()->hasRole('admin')) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $incidentQuery = Incident::query();

        if ($request->user()->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $request->user(), 'lot.immeuble');
        }

        $incident = $incidentQuery->findOrFail($id);
        $incident->delete();

        return response()->json(['success' => true, 'message' => 'Incident supprimé avec succès'], 200);
    }

    // PUT /incidents/{incident}/affecter
    public function affecter(Request $request, string $id, EmailNotificationService $emailNotifications)
    {
        if (!$request->user()->hasAnyRole(['admin', 'syndic'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $incidentQuery = Incident::query();

        if ($request->user()->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $request->user(), 'lot.immeuble');
        }

        $incident = $incidentQuery->findOrFail($id);

        if ($incident->statut === 'résolu') {
            return response()->json([
                'success' => false,
                'message' => 'Impossible d\'affecter un incident déjà résolu.',
            ], 422);
        }

        $validated = $request->validate([
            'prestataire_id' => 'required|exists:users,id',
            'note'           => 'nullable|string',
        ]);

        $prestataire = User::with('role')->findOrFail($validated['prestataire_id']);

        if (!$prestataire->hasRole('prestataire')) {
            throw ValidationException::withMessages([
                'prestataire_id' => 'L utilisateur sélectionné doit avoir le rôle prestataire.',
            ]);
        }

        $previousPrestataireId = $incident->prestataire_id;

        $incident->update([
            'prestataire_id' => $validated['prestataire_id'],
            'note'           => $validated['note'] ?? null,
            'statut'         => 'en_cours',
        ]);

        if ((int) $previousPrestataireId !== (int) $validated['prestataire_id']) {
            $freshIncident = $incident->fresh(['utilisateur', 'lot.immeuble']);
            $this->createWorkflowNotifications(
                [$prestataire],
                'Incident affecté',
                'Un incident vous a été affecté : ' . ($freshIncident->titre ?: 'Incident #' . $freshIncident->id_incident),
                '/incidents/' . $freshIncident->id_incident
            );
            $emailNotifications->sendIncidentAssignedToPrestataire($freshIncident, $prestataire);
        }

        return response()->json([
            'success' => true,
            'message' => 'Incident affecté au prestataire et mis en cours',
            'data'    => $incident->load(['utilisateur', 'prestataire', 'lot.immeuble', 'depenses']),
        ], 200);
    }

    // PUT /incidents/{incident}/resoudre
    public function resoudre(Request $request, string $id)
    {
        $user     = $request->user();
        $incidentQuery = Incident::query();

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $user, 'lot.immeuble');
        }

        $incident = $incidentQuery->findOrFail($id);

        $canResolve = $user->hasAnyRole(['admin', 'syndic'])
            || ($user->hasRole('prestataire') && (int) $incident->prestataire_id === $user->id);

        if (!$canResolve) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        if ($incident->statut === 'résolu') {
            return response()->json([
                'success' => false,
                'message' => 'Cet incident est déjà résolu.',
            ], 422);
        }

        if ($incident->statut === 'signalé') {
            return response()->json([
                'success' => false,
                'message' => 'Un incident signalé doit d\'abord être affecté avant d\'être résolu.',
            ], 422);
        }

        // Block direct resolution when an intervention is pending admin review.
        // Admin must use the validateIntervention endpoint to ensure budget consumption is recorded.
        if ($incident->interventions()->where('statut', 'soumise')->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Cet incident a une intervention soumise en attente de validation. Veuillez valider ou rejeter l\'intervention avant de résoudre l\'incident — cela enregistrera automatiquement la dépense budgétaire.',
            ], 422);
        }

        $validated = $request->validate([
            'note_resolution' => 'required|string',
        ]);

        $incident->update([
            'statut'          => 'résolu',
            'note_resolution' => $validated['note_resolution'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Incident marqué comme résolu',
            'data'    => $incident->load(['utilisateur', 'prestataire', 'lot.immeuble', 'interventions', 'depenses']),
        ], 200);
    }

    public function validateIntervention(
        Request $request,
        string $id,
        string $interventionId,
        CommunicationRecipientService $recipients,
        EmailNotificationService $emailNotifications,
        BudgetConsumptionService $budgetConsumption
    ) {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'syndic', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $incidentQuery = Incident::with(['lot.immeuble', 'prestataire', 'utilisateur']);

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $user, 'lot.immeuble');
        }

        $incident = $incidentQuery->findOrFail($id);
        $intervention = $incident->interventions()->whereKey($interventionId)->firstOrFail();

        if ($intervention->statut !== 'soumise') {
            return response()->json([
                'success' => false,
                'message' => 'Seule une intervention soumise peut être validée.',
            ], 422);
        }

        if ((float) ($intervention->cout ?? 0) <= 0) {
            throw ValidationException::withMessages([
                'cout' => 'Le coût du service doit être renseigné avant validation.',
            ]);
        }

        $validated = $request->validate([
            'note_resolution' => 'nullable|string',
            'budget_id' => 'nullable|exists:budgets,id',
            'budget_item_id' => 'nullable|exists:budget_items,id',
        ]);

        $result = DB::transaction(function () use ($incident, $intervention, $user, $validated, $budgetConsumption) {
            $budgetId = $validated['budget_id'] ?? $this->resolveBudgetIdForIncident($incident);
            $budget = null;
            $budgetItem = null;

            if ($budgetId) {
                $budget = Budget::findOrFail($budgetId);

                if ((int) $budget->immeuble_id !== (int) $incident->lot?->id_immeuble) {
                    throw ValidationException::withMessages([
                        'budget_id' => 'Le budget sélectionné doit appartenir au même immeuble que l incident.',
                    ]);
                }
            } else {
                throw ValidationException::withMessages([
                    'budget_id' => 'Un budget actif est obligatoire pour enregistrer la dépense de cette intervention.',
                ]);
            }

            if (!empty($validated['budget_item_id'])) {
                $budgetItem = BudgetItem::findOrFail($validated['budget_item_id']);

                if ((int) $budgetItem->budget_id !== (int) $budget->id) {
                    throw ValidationException::withMessages([
                        'budget_item_id' => 'Le poste budgétaire doit appartenir au budget sélectionné.',
                    ]);
                }
            }

            $intervention->update(['statut' => 'validée']);

            $incident->update([
                'statut' => 'résolu',
                'note_resolution' => $validated['note_resolution']
                    ?? $intervention->description
                    ?? 'Intervention validée par l administration.',
            ]);

            $depense = $budgetConsumption->createFromValidatedIntervention($incident, $intervention, $user, $budget, $budgetItem);

            return [
                'incident' => $incident->fresh(['utilisateur', 'prestataire', 'lot.immeuble', 'interventions.utilisateur', 'depenses']),
                'intervention' => $intervention->fresh(['utilisateur']),
                'depense' => $depense->fresh(['immeuble', 'budget', 'budgetItem', 'incident', 'intervention', 'prestataire']),
            ];
        });

        $freshIncident = $result['incident'];
        $resident = $recipients->incidentResidentRecipient($freshIncident);

        $this->createWorkflowNotifications(
            [$freshIncident->prestataire],
            'Intervention validée',
            'Votre intervention sur ' . ($freshIncident->titre ?: 'Incident #' . $freshIncident->id_incident) . ' a été validée.',
            '/incidents/' . $freshIncident->id_incident
        );

        $this->createWorkflowNotifications(
            $resident ? [$resident] : [],
            'Incident résolu',
            'Votre incident ' . ($freshIncident->titre ?: 'Incident #' . $freshIncident->id_incident) . ' a été résolu.',
            '/incidents/' . $freshIncident->id_incident
        );

        $emailNotifications->sendSystemNotification(
            [$freshIncident->prestataire],
            'Intervention validée',
            'Votre intervention sur ' . ($freshIncident->titre ?: 'Incident #' . $freshIncident->id_incident) . ' a été validée.',
            'incident',
            '/incidents/' . $freshIncident->id_incident
        );

        $emailNotifications->sendSystemNotification(
            $resident ? [$resident] : [],
            'Incident résolu',
            'Votre incident ' . ($freshIncident->titre ?: 'Incident #' . $freshIncident->id_incident) . ' a été résolu.',
            'incident',
            '/incidents/' . $freshIncident->id_incident
        );

        return response()->json([
            'success' => true,
            'message' => 'Intervention validée, incident résolu et dépense créée.',
            'data' => $result,
        ], 200);
    }

    public function rejectIntervention(
        Request $request,
        string $id,
        string $interventionId,
        EmailNotificationService $emailNotifications
    ) {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'syndic', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $incidentQuery = Incident::with(['lot.immeuble', 'prestataire', 'utilisateur']);

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $user, 'lot.immeuble');
        }

        $incident = $incidentQuery->findOrFail($id);
        $intervention = $incident->interventions()->whereKey($interventionId)->firstOrFail();

        if ($intervention->statut !== 'soumise') {
            return response()->json([
                'success' => false,
                'message' => 'Seule une intervention soumise peut être rejetée.',
            ], 422);
        }

        $validated = $request->validate([
            'reason' => 'required|string',
        ]);

        DB::transaction(function () use ($incident, $intervention, $validated) {
            $intervention->update([
                'statut' => 'rejetée',
                'notes' => trim(($intervention->notes ? $intervention->notes . "\n\n" : '') . 'Correction demandée : ' . $validated['reason']),
            ]);

            $incident->update([
                'statut' => 'correction_demandee',
                'note' => $validated['reason'],
            ]);
        });

        $this->createWorkflowNotifications(
            [$incident->prestataire],
            'Correction demandée',
            'Une correction est demandée sur votre intervention : ' . $validated['reason'],
            '/incidents/' . $incident->id_incident
        );

        $emailNotifications->sendSystemNotification(
            [$incident->prestataire],
            'Correction demandée',
            'Une correction est demandée sur votre intervention : ' . $validated['reason'],
            'incident',
            '/incidents/' . $incident->id_incident
        );

        return response()->json([
            'success' => true,
            'message' => 'Intervention rejetée et correction demandée.',
            'data' => $incident->fresh(['utilisateur', 'prestataire', 'lot.immeuble', 'interventions.utilisateur', 'depenses']),
        ], 200);
    }

    // POST /incidents/{incident}/interventions
    public function addIntervention(
        Request $request,
        string $id,
        CommunicationRecipientService $recipients,
        EmailNotificationService $emailNotifications
    )
    {
        $user     = $request->user();
        $incidentQuery = Incident::query();

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $user, 'lot.immeuble');
        }

        $incident = $incidentQuery->findOrFail($id);

        $canIntervene = $user->hasAnyRole(['admin', 'syndic'])
            || ($user->hasRole('prestataire') && (int) $incident->prestataire_id === $user->id);

        if (!$canIntervene) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        if ($incident->statut === 'résolu') {
            return response()->json([
                'success' => false,
                'message' => 'Impossible d\'ajouter une intervention à un incident déjà résolu.',
            ], 422);
        }

        $validated = $request->validate([
            'description'       => 'required|string',
            'date_intervention' => 'required|date',
            'statut'            => 'required|string|in:planifiée,en_cours,terminée,brouillon,soumise,validée,rejetée',
            'cout'              => 'nullable|numeric|min:0',
            'notes'             => 'nullable|string',
            'status_suggestion' => 'nullable|string|in:en_cours,terminee,terminée',
        ]);

        $validated['id_utilisateur'] = auth()->id();
        $validated['id_incident']    = $incident->id_incident;

        $intervention = Intervention::create($validated);

        if ($user->hasRole('prestataire') && $intervention->statut === 'soumise') {
            $incident->update(['statut' => 'en_attente_validation_admin']);

            $incidentRef  = $incident->titre ?: 'Incident #' . $incident->id_incident;
            $prestataireNom = $user->name ?: 'Le prestataire';
            $notifMessage = $prestataireNom . ' a soumis son intervention sur "' . $incidentRef . '" et attend votre validation.';
            $notifUrl     = '/incidents/' . $incident->id_incident;

            // Notify admin + syndic + comptable (all reviewers)
            $validationRecipients = $recipients->incidentValidationRecipients($incident);

            $this->createWorkflowNotifications(
                $validationRecipients,
                'Intervention à valider',
                $notifMessage,
                $notifUrl
            );

            $emailNotifications->sendSystemNotification(
                $validationRecipients,
                'Intervention à valider — ' . $incidentRef,
                $notifMessage,
                'incident',
                $notifUrl
            );
        } elseif ($incident->statut === 'signalé') {
            $incident->update(['statut' => 'en_cours']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Intervention ajoutée avec succès',
            'data'    => [
                'intervention' => $intervention->load('utilisateur'),
                'incident'     => $incident->fresh()->load([
                    'utilisateur',
                    'prestataire',
                    'lot',
                    'depenses',
                    'interventions.utilisateur',
                ]),
            ],
        ], 201);
    }

    private function resolveBudgetIdForIncident(Incident $incident): ?int
    {
        $immeubleId = $incident->lot?->id_immeuble;

        if (!$immeubleId) {
            return null;
        }

        return Budget::query()
            ->where('immeuble_id', $immeubleId)
            ->whereIn('statut', ['active', 'actif'])
            ->where(function ($query) {
                $query->whereNull('year')->orWhere('year', (int) now()->format('Y'));
            })
            ->orderByDesc('year')
            ->orderByDesc('created_at')
            ->value('id');
    }

    private function createWorkflowNotifications(iterable $users, string $title, string $message, string $url): void
    {
        $sent = [];
        $messageWithUrl = '[incident] ' . $message . ' ' . $url;

        foreach ($users as $user) {
            if (!$user instanceof User || in_array((int) $user->id, $sent, true)) {
                continue;
            }

            $sent[] = (int) $user->id;

            UserNotification::firstOrCreate(
                [
                    'titre' => $title,
                    'message' => $messageWithUrl,
                    'id_utilisateur' => $user->id,
                ],
                [
                    'lu' => false,
                    'read_at' => null,
                    'date_notification' => now(),
                ]
            );
        }
    }
}
