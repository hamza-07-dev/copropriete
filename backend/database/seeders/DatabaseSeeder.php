<?php

namespace Database\Seeders;

use App\Models\Charge;
use App\Models\Document;
use App\Models\Immeuble;
use App\Models\Lot;
use App\Models\Paiement;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(RoleSeeder::class);

        $adminRole = Role::where('nom_role', 'admin')->first();
        $syndicRole = Role::where('nom_role', 'syndic')->first();
        $ownerRole = Role::where('nom_role', 'copropriétaire')->first();

        $admin = User::firstOrCreate(
            ['email' => 'admin@copro.com'],
            [
                'name'     => 'Administrateur',
                'password' => Hash::make('password'),
                'id_role'  => $adminRole?->id_role,
            ]
        );

        $syndicOne = User::firstOrCreate(
            ['email' => 'syndic1@copro.com'],
            [
                'name'     => 'Syndic Atlas',
                'password' => Hash::make('password'),
                'id_role'  => $syndicRole?->id_role,
            ]
        );

        $syndicTwo = User::firstOrCreate(
            ['email' => 'syndic2@copro.com'],
            [
                'name'     => 'Syndic Marina',
                'password' => Hash::make('password'),
                'id_role'  => $syndicRole?->id_role,
            ]
        );

        $ownerOne = User::firstOrCreate(
            ['email' => 'owner1@copro.com'],
            [
                'name'     => 'Proprietaire Atlas',
                'password' => Hash::make('password'),
                'id_role'  => $ownerRole?->id_role,
            ]
        );

        $ownerTwo = User::firstOrCreate(
            ['email' => 'owner2@copro.com'],
            [
                'name'     => 'Proprietaire Marina',
                'password' => Hash::make('password'),
                'id_role'  => $ownerRole?->id_role,
            ]
        );

        collect([$admin, $syndicOne, $syndicTwo, $ownerOne, $ownerTwo])->each(function (User $user): void {
            $user->forceFill([
                'email_verified_at' => $user->email_verified_at ?? now(),
                'email_verification_status' => 'verified',
            ])->save();
        });

        $immeubleOne = Immeuble::updateOrCreate(
            ['nom' => 'Residence Atlas'],
            [
                'adresse'             => '10 Avenue Atlas',
                'nombre_etages'       => 5,
                'equipements_communs' => 'Ascenseur, parking',
                'id_syndic'           => $syndicOne->id,
            ]
        );

        $immeubleTwo = Immeuble::updateOrCreate(
            ['nom' => 'Residence Marina'],
            [
                'adresse'             => '22 Boulevard Marina',
                'nombre_etages'       => 7,
                'equipements_communs' => 'Jardin, parking',
                'id_syndic'           => $syndicTwo->id,
            ]
        );

        $lotOne = Lot::updateOrCreate(
            ['numero_lot' => 'A101', 'id_immeuble' => $immeubleOne->id_immeuble],
            [
                'type'            => 'Appartement',
                'surface'         => 82,
                'quote_part'      => 120,
                'id_proprietaire' => $ownerOne->id,
            ]
        );

        $lotTwo = Lot::updateOrCreate(
            ['numero_lot' => 'M201', 'id_immeuble' => $immeubleTwo->id_immeuble],
            [
                'type'            => 'Appartement',
                'surface'         => 96,
                'quote_part'      => 145,
                'id_proprietaire' => $ownerTwo->id,
            ]
        );

        $documentFiles = Storage::disk('public')->files('documents');
        $atlasDefaultPath = 'documents/pv-ag-atlas.pdf';
        $marinaDefaultPath = 'documents/contrat-marina.pdf';
        $atlasFilePath = $documentFiles[0] ?? $atlasDefaultPath;
        $marinaFilePath = $documentFiles[1] ?? $documentFiles[0] ?? $marinaDefaultPath;

        Document::updateOrCreate(
            ['titre' => 'PV AG Atlas', 'id_immeuble' => $immeubleOne->id_immeuble],
            [
                'type'        => 'PV',
                'fichier'     => $atlasFilePath,
                'description' => 'Proces-verbal annuel Atlas',
                'date_upload' => '2026-04-01',
            ]
        );

        Document::updateOrCreate(
            ['titre' => 'Contrat Maintenance Marina', 'id_immeuble' => $immeubleTwo->id_immeuble],
            [
                'type'        => 'Contrat',
                'fichier'     => $marinaFilePath,
                'description' => 'Contrat de maintenance Marina',
                'date_upload' => '2026-04-02',
            ]
        );

        $chargeOne = Charge::updateOrCreate(
            ['libelle' => 'Charge trimestrielle Atlas', 'id_immeuble' => $immeubleOne->id_immeuble],
            [
                'montant'     => 1500.00,
                'date_charge' => '2026-04-01',
                'description' => 'Charge de copropriete Atlas',
                'type_charge' => 'ordinaire',
                'periode'     => 'T1 2026',
            ]
        );

        $chargeTwo = Charge::updateOrCreate(
            ['libelle' => 'Charge trimestrielle Marina', 'id_immeuble' => $immeubleTwo->id_immeuble],
            [
                'montant'     => 1850.00,
                'date_charge' => '2026-04-01',
                'description' => 'Charge de copropriete Marina',
                'type_charge' => 'ordinaire',
                'periode'     => 'T1 2026',
            ]
        );

        Paiement::updateOrCreate(
            ['id_charge' => $chargeOne->id_charge, 'id_utilisateur' => $ownerOne->id],
            [
                'montant'       => 1500.00,
                'date_paiement' => '2026-04-03',
                'statut'        => 'payÃ©',
                'mode_paiement' => 'virement',
            ]
        );

        Paiement::updateOrCreate(
            ['id_charge' => $chargeTwo->id_charge, 'id_utilisateur' => $ownerTwo->id],
            [
                'montant'       => 1850.00,
                'date_paiement' => '2026-04-04',
                'statut'        => 'en_attente',
                'mode_paiement' => 'cheque',
            ]
        );
    }
}
