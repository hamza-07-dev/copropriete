<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Annonce;
use App\Models\Charge;
use App\Models\Depense;
use App\Models\Document;
use App\Models\Incident;
use App\Models\Immeuble;
use App\Models\Lot;
use App\Models\Notification;
use App\Models\Paiement;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $user = $request->user();

        if ($user->hasAnyRole(['admin', 'syndic'])) {
            return $this->adminDashboard($user);
        }

        if ($user->hasRole('comptable')) {
            return $this->comptableDashboard();
        }

        return $this->residentDashboard($user);
    }

    private function adminDashboard($user)
    {
        $immeublesQuery = Immeuble::query();
        $this->scopeImmeublesForManager($immeublesQuery, $user);
        $immeubles_total = $immeublesQuery->count();

        $lotsLibresQuery = Lot::whereNull('id_proprietaire');
        $this->scopeByImmeubleRelation($lotsLibresQuery, $user);
        $lots_libres = $lotsLibresQuery->count();

        $impayesQuery = Paiement::where('statut', 'impayé')
            ->with(['utilisateur', 'charge.immeuble'])
            ->latest('date_paiement');
        $this->scopeByImmeubleRelation($impayesQuery, $user, 'charge.immeuble');
        $impayes = $impayesQuery->paginate(20);

        $depensesQuery = Depense::whereMonth('date_expense', now()->month)
            ->whereYear('date_expense', now()->year);
        $this->scopeByImmeubleRelation($depensesQuery, $user);
        $depenses_mois = $depensesQuery->sum('montant');

        $incidentsEnCoursQuery = Incident::where('statut', 'en_cours');
        $incidentsSignalesQuery = Incident::where('statut', 'signalé');
        $this->scopeByImmeubleRelation($incidentsEnCoursQuery, $user, 'lot.immeuble');
        $this->scopeByImmeubleRelation($incidentsSignalesQuery, $user, 'lot.immeuble');
        $incidents_en_cours = $incidentsEnCoursQuery->count();
        $incidents_signales = $incidentsSignalesQuery->count();

        $chargesQuery = Charge::whereYear('date_charge', now()->year);
        $this->scopeByImmeubleRelation($chargesQuery, $user);
        $total_charges_annee = $chargesQuery->sum('montant');

        $paiementsQuery = Paiement::where('statut', 'payé')
            ->whereYear('date_paiement', now()->year);
        $this->scopeByImmeubleRelation($paiementsQuery, $user, 'charge.immeuble');
        $total_paiements_annee = $paiementsQuery->sum('montant');

        $recentsIncidentsQuery = Incident::with(['utilisateur', 'lot.immeuble'])
            ->latest('created_at')
            ->take(5);
        $this->scopeByImmeubleRelation($recentsIncidentsQuery, $user, 'lot.immeuble');
        $recents_incidents = $recentsIncidentsQuery->get();

        $documentsRecentsQuery = Document::with('immeuble')
            ->latest('created_at')
            ->take(5);
        $this->scopeByImmeubleRelation($documentsRecentsQuery, $user);
        $documents_recents = $documentsRecentsQuery->get();

        return response()->json([
            'success' => true,
            'data' => [
                'immeubles_total' => $immeubles_total,
                'lots_libres' => $lots_libres,
                'impayes' => $impayes,
                'depenses_mois' => $depenses_mois,
                'incidents_en_cours' => $incidents_en_cours,
                'incidents_signales' => $incidents_signales,
                'total_charges_annee' => $total_charges_annee,
                'total_paiements_annee' => $total_paiements_annee,
                'recents_incidents' => $recents_incidents,
                'documents_recents' => $documents_recents,
            ],
        ], 200);
    }

    private function comptableDashboard()
    {
        $total_charges = Charge::whereYear('date_charge', now()->year)->sum('montant');
        $total_paiements = Paiement::where('statut', 'payé')
            ->whereYear('date_paiement', now()->year)
            ->sum('montant');
        $total_depenses = Depense::whereYear('date_expense', now()->year)->sum('montant');
        $impayes_count = Paiement::where('statut', 'impayé')->count();

        $depenses_par_mois = Depense::selectRaw('MONTH(date_expense) as mois, SUM(montant) as total')
            ->whereYear('date_expense', now()->year)
            ->groupBy('mois')
            ->orderBy('mois')
            ->get();

        return response()->json([
            'success' => true,
            'data' => [
                'total_charges' => $total_charges,
                'total_paiements' => $total_paiements,
                'total_depenses' => $total_depenses,
                'solde' => $total_paiements - $total_depenses,
                'impayes_count' => $impayes_count,
                'depenses_par_mois' => $depenses_par_mois,
            ],
        ], 200);
    }

    private function residentDashboard($user)
    {
        $incidentQuery = Incident::with(['lot.immeuble'])
            ->latest('created_at')
            ->take(5);

        if ($user->hasRole('prestataire')) {
            $incidentQuery->where('prestataire_id', $user->id);
        } else {
            $incidentQuery->where('id_utilisateur', $user->id);
        }

        $mes_incidents = $incidentQuery->get();

        $notifications_non_lues = Notification::where('id_utilisateur', $user->id)
            ->where('lu', false)
            ->count();

        $immeubleIds = $user->lots()->pluck('id_immeuble')->unique()->values()->all();

        if (empty($immeubleIds)) {
            $annonces = collect();
            $documents_recents = collect();
        } else {
            $annonces = Annonce::whereIn('id_immeuble', $immeubleIds)
                ->with('immeuble')
                ->latest()
                ->take(5)
                ->get();

            $documents_recents = Document::whereIn('id_immeuble', $immeubleIds)
                ->with('immeuble')
                ->latest()
                ->take(5)
                ->get();
        }

        $mes_paiements = Paiement::where('id_utilisateur', $user->id)
            ->with('charge')
            ->latest('date_paiement')
            ->take(5)
            ->get();

        return response()->json([
            'success' => true,
            'data' => [
                'mes_incidents' => $mes_incidents,
                'notifications_non_lues' => $notifications_non_lues,
                'annonces' => $annonces,
                'mes_paiements' => $mes_paiements,
                'documents_recents' => $documents_recents,
            ],
        ], 200);
    }
}
