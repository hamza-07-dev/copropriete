<?php

namespace App\Http\Controllers;

use App\Mail\DepensePaymentMail;
use App\Models\BudgetItem;
use App\Models\Depense;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

class DepenseController extends Controller
{
    public function index(Request $request)
    {
        if (!$request->user()->hasAnyRole(['admin', 'comptable', 'syndic'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $base = Depense::query()
            ->when($request->filled('budget_id'), fn ($q) => $q->where('budget_id', $request->integer('budget_id')))
            ->when($request->filled('immeuble_id'), fn ($q) => $q->where('id_immeuble', $request->integer('immeuble_id')))
            ->when($request->filled('search'), function ($q) use ($request) {
                $search = '%' . $request->get('search') . '%';
                $q->where(function ($inner) use ($search) {
                    $inner->where('libelle', 'like', $search)
                        ->orWhere('description', 'like', $search)
                        ->orWhereHas('prestataire', fn ($pq) => $pq->where('name', 'like', $search))
                        ->orWhereHas('incident', fn ($iq) => $iq->where('titre', 'like', $search));
                });
            });

        // Stats on full filtered set (before pagination)
        $totalAmount  = (clone $base)->sum('montant');
        $totalCount   = (clone $base)->count();
        $thisMonth    = (clone $base)
            ->whereMonth('date_expense', now()->month)
            ->whereYear('date_expense', now()->year)
            ->sum('montant');

        $items = $base
            ->with(['incident', 'prestataire', 'budgetItem.budget', 'immeuble'])
            ->orderByDesc('date_expense')
            ->paginate((int) $request->get('per_page', 20));

        return response()->json([
            'success' => true,
            'data'    => $items,
            'stats'   => [
                'total_amount' => (float) $totalAmount,
                'count'        => (int) $totalCount,
                'this_month'   => (float) $thisMonth,
            ],
        ], 200);
    }

    public function show(Request $request, string $id)
    {
        if (!$request->user()->hasAnyRole(['admin', 'comptable', 'syndic'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $item = BudgetItem::with([
            'budget.immeuble',
            'depenses.incident',
            'depenses.intervention',
            'depenses.prestataire',
        ])->findOrFail($id);

        return response()->json(['success' => true, 'data' => $this->trackingRow($item, true)], 200);
    }

    public function myReceipts(Request $request)
    {
        $user = $request->user();

        $depenses = Depense::with(['incident', 'budgetItem.budget.immeuble'])
            ->where('prestataire_id', $user->id)
            ->where('statut', 'payee')
            ->orderByDesc('date_paiement')
            ->get();

        return response()->json(['success' => true, 'data' => $depenses], 200);
    }

    public function payDepense(Request $request, string $id)
    {
        if (!$request->user()->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $depense = Depense::with([
            'prestataire',
            'incident.lot.immeuble',
            'budgetItem.budget.immeuble',
            'intervention',
        ])->findOrFail($id);

        if ($depense->statut === 'payee') {
            return response()->json(['success' => false, 'message' => 'Cette dépense a déjà été payée.'], 422);
        }

        $paidBy    = $request->user();
        $prestataire = $depense->prestataire;
        $incident  = $depense->incident;
        $immeuble  = $depense->budgetItem?->budget?->immeuble ?? $incident?->lot?->immeuble;

        // Generate PDF
        $pdf = Pdf::loadView('receipts.depense_payment', [
            'depense'     => $depense,
            'prestataire' => $prestataire,
            'paidBy'      => $paidBy,
            'incident'    => $incident,
            'immeuble'    => $immeuble,
        ]);

        $pdfContent  = $pdf->output();
        $filename    = 'receipts/DEP-' . str_pad($depense->id_depense, 5, '0', STR_PAD_LEFT) . '-' . now()->format('Ymd') . '.pdf';

        Storage::disk('local')->put($filename, $pdfContent);

        $depense->update([
            'statut'       => 'payee',
            'date_paiement' => now()->toDateString(),
            'receipt_path'  => $filename,
        ]);

        // Send email with PDF attachment to prestataire
        if ($prestataire?->email) {
            try {
                Mail::to($prestataire->email)->send(
                    new DepensePaymentMail($depense, $prestataire, $paidBy, $pdfContent)
                );
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('Could not send payment receipt email.', [
                    'depense_id'     => $depense->id_depense,
                    'prestataire_id' => $prestataire->id,
                    'error'          => $e->getMessage(),
                ]);
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Paiement enregistré et reçu envoyé au prestataire.',
            'data'    => [
                'id_depense'    => $depense->id_depense,
                'statut'        => $depense->statut,
                'date_paiement' => $depense->date_paiement,
                'receipt_path'  => $depense->receipt_path,
            ],
        ], 200);
    }

    public function downloadReceipt(Request $request, string $id)
    {
        $user    = $request->user();
        $depense = Depense::with(['prestataire'])->findOrFail($id);

        $isAdminOrComptable = $user->hasAnyRole(['admin', 'comptable', 'syndic']);
        $isOwner = $depense->prestataire_id && (int) $depense->prestataire_id === (int) $user->id;

        if (!$isAdminOrComptable && !$isOwner) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        if (!$depense->receipt_path || !Storage::disk('local')->exists($depense->receipt_path)) {
            return response()->json(['success' => false, 'message' => 'Reçu non disponible.'], 404);
        }

        $content  = Storage::disk('local')->get($depense->receipt_path);
        $filename = 'recu-paiement-DEP-' . str_pad($depense->id_depense, 5, '0', STR_PAD_LEFT) . '.pdf';

        return response($content, 200, [
            'Content-Type'        => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
        ]);
    }

    public function store()
    {
        return $this->manualMutationDisabled();
    }

    public function update()
    {
        return $this->manualMutationDisabled();
    }

    public function destroy()
    {
        return $this->manualMutationDisabled();
    }

    private function trackingRow(BudgetItem $item, bool $includeEntries = false): array
    {
        $consumed = (float) ($item->depenses_total ?? $item->montant_consomme ?? 0);
        $planned = (float) $item->montant_prevu;

        $row = [
            'id' => $item->id,
            'budget_item_id' => $item->id,
            'budget_id' => $item->budget_id,
            'libelle' => $item->libelle,
            'categorie' => $item->categorie,
            'description' => $item->description,
            'montant_prevu' => $planned,
            'montant_consomme' => $consumed,
            'restant' => $planned - $consumed,
            'taux_consommation' => $planned > 0 ? round(($consumed / $planned) * 100, 2) : null,
            'depenses_count' => $item->depenses_count ?? $item->depenses()->count(),
            'budget' => $item->budget,
            'immeuble' => $item->budget?->immeuble,
        ];

        if ($includeEntries) {
            $row['depenses'] = $item->depenses;
        }

        return $row;
    }

    private function manualMutationDisabled()
    {
        return response()->json([
            'success' => false,
            'message' => 'La création et la modification manuelles des dépenses sont désactivées. Les dépenses proviennent des interventions validées et du suivi budgétaire.',
        ], 405);
    }
}
