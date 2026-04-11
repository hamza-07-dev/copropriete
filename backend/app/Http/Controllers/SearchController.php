<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Annonce;
use App\Models\Document;
use App\Models\Incident;
use App\Models\Locataire;
use App\Models\Lot;
use App\Models\Proprietaire;
use Illuminate\Http\Request;

class SearchController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $q = $request->get('q', '');

        if (mb_strlen(trim($q)) < 2) {
            return response()->json([
                'success' => false,
                'message' => 'Le terme de recherche doit contenir au moins 2 caractères',
            ], 422);
        }

        $term       = '%' . $q . '%';
        $user       = $request->user();
        $isPrivileged = $user->hasAnyRole(['admin', 'syndic']);

        // Lots — all authenticated users can see lot listings
        $lotsQuery = Lot::where(function ($q) use ($term) {
            $q->where('numero_lot', 'like', $term)
              ->orWhere('type', 'like', $term);
        })
            ->with('immeuble');
        $this->scopeByImmeubleRelation($lotsQuery, $user);
        $lots = $lotsQuery->get();

        // Incidents — privileged see all; prestataire sees own + assigned; others see only their own
        $incidentQuery = Incident::where(function ($q) use ($term) {
            $q->where('description', 'like', $term)
              ->orWhere('categorie', 'like', $term);
        })->with(['utilisateur', 'lot']);

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $user, 'lot.immeuble');
        } elseif ($user->hasRole('prestataire')) {
            $incidentQuery->where(function ($q) use ($user) {
                $q->where('id_utilisateur', $user->id)
                  ->orWhere('prestataire_id', $user->id);
            });
        } elseif (!$isPrivileged) {
            $incidentQuery->where('id_utilisateur', $user->id);
        }

        $incidents = $incidentQuery->get();

        // Documents — all authenticated users can see documents
        $documentsQuery = Document::where(function ($q) use ($term) {
            $q->where('titre', 'like', $term)
              ->orWhere('type', 'like', $term);
        })
            ->with('immeuble');
        $this->scopeByImmeubleRelation($documentsQuery, $user);
        $documents = $documentsQuery->get();

        // Annonces — all authenticated users
        $annoncesQuery = Annonce::where(function ($q) use ($term) {
            $q->where('titre', 'like', $term)
              ->orWhere('contenu', 'like', $term);
        })
            ->with('immeuble');
        $this->scopeByImmeubleRelation($annoncesQuery, $user);
        $annonces = $annoncesQuery->get();

        $data = [
            'lots'      => $lots,
            'incidents' => $incidents,
            'documents' => $documents,
            'annonces'  => $annonces,
        ];

        // Locataires and proprietaires — privileged only (PII data)
        if ($isPrivileged) {
            $locatairesQuery = Locataire::where(function ($q) use ($term) {
                $q->where('nom', 'like', $term)
                    ->orWhere('prenom', 'like', $term)
                    ->orWhere('email', 'like', $term);
            });

            if ($user->hasRole('syndic')) {
                $locatairesQuery->whereHas('lots.immeuble', function ($q) use ($user) {
                    $q->where('id_syndic', $user->id);
                });
            }

            $data['locataires'] = $locatairesQuery->get();

            $proprietairesQuery = Proprietaire::where(function ($q) use ($term) {
                $q->where('nom', 'like', $term)
                    ->orWhere('prenom', 'like', $term)
                    ->orWhere('email', 'like', $term);
            });

            if ($user->hasRole('syndic')) {
                $proprietairesQuery->whereHas('lots.immeuble', function ($q) use ($user) {
                    $q->where('id_syndic', $user->id);
                });
            }

            $data['proprietaires'] = $proprietairesQuery->get();
        }

        return response()->json(['success' => true, 'data' => $data], 200);
    }
}
