<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\ImmeubleController;
use App\Http\Controllers\LotController;
use App\Http\Controllers\IncidentController;
use App\Http\Controllers\InterventionController;
use App\Http\Controllers\PaiementController;
use App\Http\Controllers\ChargeController;
use App\Http\Controllers\BudgetController;
use App\Http\Controllers\DepenseController;
use App\Http\Controllers\MessageController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\NotificationPreferenceController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\LocataireController;
use App\Http\Controllers\ProprietaireController;
use App\Http\Controllers\LocationController;
use App\Http\Controllers\ResidentAccountController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\SearchController;
use App\Http\Controllers\AnnonceController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\AdminVerificationController;
use App\Http\Controllers\ChargeTemplateController;

// Public routes
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::post('/auth/verify-email-code', [AuthController::class, 'verifyEmailCode']);
Route::post('/auth/resend-email-code', [AuthController::class, 'resendEmailCode']);
Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
Route::post('/reset-password', [AuthController::class, 'resetPassword']);
Route::post('/webhooks/paypal', [PaiementController::class, 'paypalWebhook']);

// Protected routes
Route::middleware('auth:sanctum')->group(function () {

    Route::get('/profile', [AuthController::class, 'profile']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::middleware('email.verified')->group(function () {

    Route::put('/profile', [AuthController::class, 'updateProfile']);
    Route::get('/profile/details', [ProfileController::class, 'details']);
    Route::post('/profile/photo', [ProfileController::class, 'uploadPhoto']);
    Route::post('/profile/verification-submit', [ProfileController::class, 'submitVerification']);
    Route::get('/dashboard', [DashboardController::class, 'index']);
    Route::get('/search', [SearchController::class, 'index']);
    Route::get('charges', [ChargeController::class, 'index']);
    Route::get('charges/{charge}', [ChargeController::class, 'show']);
    Route::get('finance/balances', [BudgetController::class, 'balances']);

    // Charge templates — readable by admin/syndic/comptable
    Route::get('charge-templates', [ChargeTemplateController::class, 'index']);
    Route::get('charge-templates/{template}', [ChargeTemplateController::class, 'show']);
    Route::get('documents', [DocumentController::class, 'index']);
    Route::get('documents/{document}', [DocumentController::class, 'show']);
    Route::get('documents/{document}/download', [DocumentController::class, 'download']);

    Route::middleware('role:admin,syndic,comptable')->group(function () {
        Route::get('depenses', [DepenseController::class, 'index']);
        Route::get('depenses/{depense}', [DepenseController::class, 'show']);
    });

    // Prestataire receipt area — dedicated namespace, no role restriction beyond auth+email
    // These are separate from the admin depenses area to avoid any route shadowing
    Route::get('prestataire/receipts', [DepenseController::class, 'myReceipts']);
    Route::get('prestataire/receipts/{depense}/download', [DepenseController::class, 'downloadReceipt']);

    // Receipt download for admin/syndic/comptable via depenses area
    Route::middleware('role:admin,syndic,comptable')->group(function () {
        Route::get('depenses/{depense}/receipt', [DepenseController::class, 'downloadReceipt']);
    });

    Route::middleware('role:admin,comptable')->group(function () {
        Route::post('depenses/{depense}/pay', [DepenseController::class, 'payDepense']);
    });

    // All authenticated users can read annonces
    Route::get('annonces', [AnnonceController::class, 'index']);
    Route::get('annonces/{id}', [AnnonceController::class, 'show']);

    // Admin only
    Route::middleware('role:admin')->group(function () {
        Route::apiResource('roles', RoleController::class);
        Route::apiResource('users', UserController::class);

        // Verification management
        Route::get('admin/verifications',                        [AdminVerificationController::class, 'index']);
        Route::get('admin/verifications/{user}',                 [AdminVerificationController::class, 'show']);
        Route::put('admin/verifications/{user}/approve',         [AdminVerificationController::class, 'approve']);
        Route::put('admin/verifications/{user}/reject',          [AdminVerificationController::class, 'reject']);
        Route::get('admin/verifications/{user}/cin/{type}',      [AdminVerificationController::class, 'serveCin']);
    });

    // Nested: lots by immeuble — all authenticated users can read
    Route::get('immeubles/{immeuble}/lots', [LotController::class, 'getByImmeuble']);

    Route::middleware('role:admin,syndic,comptable')->group(function () {
        Route::get('immeubles', [ImmeubleController::class, 'index']);
        Route::get('immeubles/{immeuble}', [ImmeubleController::class, 'show']);
        Route::get('lots', [LotController::class, 'index']);
        Route::get('lots/{lot}', [LotController::class, 'show']);
    });

    // Admin + syndic
    Route::middleware('role:admin,syndic')->group(function () {
        Route::post('immeubles', [ImmeubleController::class, 'store']);
        Route::put('immeubles/{immeuble}', [ImmeubleController::class, 'update']);
        Route::patch('immeubles/{immeuble}', [ImmeubleController::class, 'update']);
        Route::delete('immeubles/{immeuble}', [ImmeubleController::class, 'destroy']);
        Route::post('lots', [LotController::class, 'store']);
        Route::put('lots/{lot}', [LotController::class, 'update']);
        Route::patch('lots/{lot}', [LotController::class, 'update']);
        Route::delete('lots/{lot}', [LotController::class, 'destroy']);
        Route::post('lots/{lot}/affecter', [LotController::class, 'affecter']);
        Route::post('lots/{lot}/liberer',  [LotController::class, 'liberer']);
        Route::apiResource('proprietaires', ProprietaireController::class);
        Route::apiResource('locations', LocationController::class);
        Route::get('resident-accounts', [ResidentAccountController::class, 'index']);
        Route::put('resident-accounts/{user}/assignment', [ResidentAccountController::class, 'assign']);
        Route::delete('resident-accounts/{user}/assignment', [ResidentAccountController::class, 'unlink']);
        Route::post('annonces', [AnnonceController::class, 'store']);
        Route::put('annonces/{id}', [AnnonceController::class, 'update']);
        Route::patch('annonces/{id}', [AnnonceController::class, 'update']);
        Route::delete('annonces/{id}', [AnnonceController::class, 'destroy']);
    });

    // All authenticated users — read-only endpoints (no verification needed)
    Route::get('incidents',             [IncidentController::class, 'index']);
    Route::get('incidents/{incident}',  [IncidentController::class, 'show']);
    Route::get('paiements',             [PaiementController::class, 'index']);
    Route::get('finance-payers',        [PaiementController::class, 'financePayers']);
    Route::get('paiements/paypal/config', [PaiementController::class, 'paypalConfig']);
    Route::get('paiements/{paiement}',  [PaiementController::class, 'show']);
    Route::get('messages',              [MessageController::class, 'index']);
    Route::get('messages/{message}',    [MessageController::class, 'show']);
    Route::get('interventions',         [InterventionController::class, 'index']);
    Route::get('interventions/{intervention}', [InterventionController::class, 'show']);

    // Sensitive mutations — require verified account
    Route::middleware('verified.account')->group(function () {
        Route::post('incidents',                              [IncidentController::class, 'store']);
        Route::put('incidents/{incident}',                   [IncidentController::class, 'update']);
        Route::patch('incidents/{incident}',                 [IncidentController::class, 'update']);
        Route::delete('incidents/{incident}',                [IncidentController::class, 'destroy']);
        Route::put('incidents/{incident}/affecter',          [IncidentController::class, 'affecter']);
        Route::put('incidents/{incident}/resoudre',          [IncidentController::class, 'resoudre']);
        Route::post('incidents/{incident}/interventions',    [IncidentController::class, 'addIntervention']);
        Route::put('incidents/{incident}/interventions/{intervention}/validate', [IncidentController::class, 'validateIntervention']);
        Route::put('incidents/{incident}/interventions/{intervention}/reject',   [IncidentController::class, 'rejectIntervention']);
        Route::post('interventions',                         [InterventionController::class, 'store']);
        Route::put('interventions/{intervention}',           [InterventionController::class, 'update']);
        Route::patch('interventions/{intervention}',         [InterventionController::class, 'update']);
        Route::delete('interventions/{intervention}',        [InterventionController::class, 'destroy']);
        Route::post('paiements',                             [PaiementController::class, 'store']);
        Route::put('paiements/{paiement}',                   [PaiementController::class, 'update']);
        Route::patch('paiements/{paiement}',                 [PaiementController::class, 'update']);
        Route::delete('paiements/{paiement}',                [PaiementController::class, 'destroy']);
        Route::post('paiements/paypal/create-order',         [PaiementController::class, 'createPayPalOrder']);
        Route::post('paiements/paypal/capture-order',        [PaiementController::class, 'capturePayPalOrder']);
        Route::post('paiements/{paiement}/confirm',          [PaiementController::class, 'confirmManual']);
        Route::post('paiements/{paiement}/reject',           [PaiementController::class, 'rejectManual']);
        Route::post('messages',                              [MessageController::class, 'store']);
        Route::put('messages/{message}',                     [MessageController::class, 'update']);
        Route::patch('messages/{message}',                   [MessageController::class, 'update']);
        Route::delete('messages/{message}',                  [MessageController::class, 'destroy']);
    });
    Route::get('notifications/unread-count',  [NotificationController::class, 'unreadCount']);
    Route::put('notifications/read-all',      [NotificationController::class, 'readAll']);
    Route::apiResource('notifications', NotificationController::class);
    Route::get('notification-preferences', [NotificationPreferenceController::class, 'show']);
    Route::put('notification-preferences', [NotificationPreferenceController::class, 'update']);
    Route::middleware('role:admin,syndic')->group(function () {
        Route::apiResource('locataires', LocataireController::class);
    });

    // Budget read access — admin, comptable, and syndic (needed for intervention validation)
    Route::middleware('role:admin,syndic,comptable')->group(function () {
        Route::get('budgets', [BudgetController::class, 'index']);
        Route::get('budgets/{budget}', [BudgetController::class, 'show']);
    });

    // Finance mutations — comptable is the main operator; admin keeps override.
    Route::middleware('role:admin,comptable')->group(function () {
        Route::post('charges', [ChargeController::class, 'store']);
        Route::put('charges/{charge}', [ChargeController::class, 'update']);
        Route::patch('charges/{charge}', [ChargeController::class, 'update']);
        Route::delete('charges/{charge}', [ChargeController::class, 'destroy']);
        Route::post('budgets', [BudgetController::class, 'store']);
        Route::put('budgets/{budget}', [BudgetController::class, 'update']);
        Route::patch('budgets/{budget}', [BudgetController::class, 'update']);
        Route::post('budgets/{budget}/activate', [BudgetController::class, 'activate']);
        Route::post('budgets/{budget}/close', [BudgetController::class, 'close']);
        Route::delete('budgets/{budget}', [BudgetController::class, 'destroy']);
        // Charge template write
        Route::post('charge-templates', [ChargeTemplateController::class, 'store']);
        Route::put('charge-templates/{template}', [ChargeTemplateController::class, 'update']);
        Route::patch('charge-templates/{template}', [ChargeTemplateController::class, 'update']);
        Route::delete('charge-templates/{template}', [ChargeTemplateController::class, 'destroy']);
    });

    Route::middleware('role:admin,comptable')->group(function () {
        Route::delete('documents/{document}', [DocumentController::class, 'destroy']);
    });

    Route::middleware('role:admin,syndic,comptable')->group(function () {
        Route::post('documents', [DocumentController::class, 'store']);
        Route::put('documents/{document}', [DocumentController::class, 'update']);
        Route::patch('documents/{document}', [DocumentController::class, 'update']);
    });

    });
});
