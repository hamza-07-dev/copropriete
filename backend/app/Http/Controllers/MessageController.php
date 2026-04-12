<?php

namespace App\Http\Controllers;

use App\Models\Message;
use App\Services\EmailNotificationService;
use Illuminate\Http\Request;

class MessageController extends Controller
{
    public function index(Request $request)
    {
        $messages = Message::with(['sender.role', 'receiver.role'])
            ->latest('date_message')
            ->paginate(20);

        return response()->json(['success' => true, 'data' => $messages], 200);
    }

    public function store(Request $request, EmailNotificationService $emailNotifications)
    {
        $validated = $request->validate([
            'contenu' => 'required|string',
            'id_utilisateur_receiver' => 'nullable|exists:users,id',
        ]);

        $message = Message::create([
            'contenu' => $validated['contenu'],
            'id_utilisateur_sender' => $request->user()->id,
            // The shared chat reuses the existing schema: when no explicit
            // receiver is provided, store the sender as receiver as well.
            'id_utilisateur_receiver' => $validated['id_utilisateur_receiver'] ?? $request->user()->id,
            'date_message' => now(),
            'lu' => true,
        ]);

        $emailNotifications->sendNewMessage($message);

        return response()->json([
            'success' => true,
            'message' => 'Message envoye avec succes',
            'data' => $message->load(['sender.role', 'receiver.role']),
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $message = Message::with(['sender.role', 'receiver.role'])->findOrFail($id);

        return response()->json(['success' => true, 'data' => $message], 200);
    }

    public function update(Request $request, string $id)
    {
        $message = Message::findOrFail($id);

        if ($message->id_utilisateur_sender != $request->user()->id && !$request->user()->hasAnyRole(['admin', 'syndic'])) {
            return response()->json(['success' => false, 'message' => 'Acces refuse'], 403);
        }

        $validated = $request->validate([
            'contenu' => 'required|string',
        ]);

        $message->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Message modifie avec succes',
            'data' => $message->load(['sender.role', 'receiver.role']),
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        $message = Message::findOrFail($id);

        if ($message->id_utilisateur_sender != $request->user()->id && !$request->user()->hasAnyRole(['admin', 'syndic'])) {
            return response()->json(['success' => false, 'message' => 'Acces refuse'], 403);
        }

        $message->delete();

        return response()->json(['success' => true, 'message' => 'Message supprime avec succes'], 200);
    }
}
