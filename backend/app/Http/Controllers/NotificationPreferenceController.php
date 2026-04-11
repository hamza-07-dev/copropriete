<?php

namespace App\Http\Controllers;

use App\Models\NotificationPreference;
use Illuminate\Http\Request;

class NotificationPreferenceController extends Controller
{
    public function show(Request $request)
    {
        $preferences = $this->getOrCreatePreferences($request->user()->id);

        return response()->json([
            'success' => true,
            'data' => $preferences,
        ], 200);
    }

    public function update(Request $request)
    {
        $validated = $request->validate([
            'urgent_incidents' => 'required|boolean',
            'late_payments' => 'required|boolean',
            'new_messages' => 'required|boolean',
            'shared_documents' => 'required|boolean',
            'system_updates' => 'required|boolean',
            'security_email' => 'sometimes|boolean',
            'annonces_email' => 'sometimes|boolean',
            'urgent_incidents_email' => 'sometimes|boolean',
            'late_payments_email' => 'sometimes|boolean',
            'new_messages_email' => 'sometimes|boolean',
            'shared_documents_email' => 'sometimes|boolean',
            'system_updates_email' => 'sometimes|boolean',
        ]);

        $preferences = $this->getOrCreatePreferences($request->user()->id);
        $preferences->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Preferences mises a jour avec succes',
            'data' => $preferences->fresh(),
        ], 200);
    }

    protected function getOrCreatePreferences(int $userId): NotificationPreference
    {
        return NotificationPreference::firstOrCreate(
            ['id_utilisateur' => $userId],
            NotificationPreference::defaults()
        );
    }
}
