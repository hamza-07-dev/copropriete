<?php

namespace App\Http\Controllers;

use App\Models\Notification;
use App\Models\User;
use App\Services\CommunicationRecipientService;
use App\Services\EmailNotificationService;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        $query = Notification::with('utilisateur')
            ->latest('date_notification');

        if (!$user->hasRole('admin')) {
            $query->where('id_utilisateur', $user->id);
        }

        $notifications = $query->paginate(20);

        return response()->json(['success' => true, 'data' => $notifications], 200);
    }

    public function store(
        Request $request,
        CommunicationRecipientService $recipients,
        EmailNotificationService $emailNotifications
    )
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'syndic'])) {
            return response()->json(['success' => false, 'message' => 'Acces refuse'], 403);
        }

        $validated = $request->validate([
            'titre' => 'required|string|max:255',
            'message' => 'required|string',
            'type' => 'nullable|string|max:50',
            'audience_type' => 'required|in:all,roles,users,immeubles',
            'user_ids' => 'nullable|array',
            'user_ids.*' => 'integer|exists:users,id',
            'roles' => 'nullable|array',
            'roles.*' => 'string',
            'immeuble_ids' => 'nullable|array',
            'immeuble_ids.*' => 'integer|exists:immeubles,id_immeuble',
            'related_url' => 'nullable|string|max:255',
            // Backward compatibility for the current frontend modal.
            'audience' => 'nullable|in:all,single',
            'id_utilisateur' => 'nullable|exists:users,id',
        ]);

        $audienceType = $validated['audience_type']
            ?? (($validated['audience'] ?? null) === 'all' ? 'all' : 'users');

        if ($audienceType === 'roles') {
            $roles = $validated['roles'] ?? [];

            if (!$roles) {
                return response()->json([
                    'success' => false,
                    'message' => 'Aucun role selectionne',
                ], 422);
            }

        } elseif ($audienceType === 'users') {
            $userIds = $validated['user_ids'] ?? [];

            if (!$userIds && !empty($validated['id_utilisateur'])) {
                $userIds = [(int) $validated['id_utilisateur']];
            }

            if (!$userIds) {
                return response()->json([
                    'success' => false,
                    'message' => 'Aucun destinataire selectionne',
                ], 422);
            }

        } elseif ($audienceType === 'immeubles' && empty($validated['immeuble_ids'])) {
            return response()->json([
                'success' => false,
                'message' => 'Aucun immeuble selectionne',
            ], 422);
        }

        $targetUsers = $recipients->notificationRecipients($user, $validated);
        $targetUserIds = $targetUsers->pluck('id')->all();

        if (!$targetUserIds) {
            return response()->json([
                'success' => false,
                'message' => 'Aucun destinataire trouve',
            ], 422);
        }

        $createdIds = collect($targetUserIds)->map(function ($targetUserId) use ($validated) {
            $notification = Notification::create([
                'titre' => $validated['titre'],
                'message' => $this->buildNotificationMessage($validated),
                'lu' => false,
                'read_at' => null,
                'id_utilisateur' => $targetUserId,
                'date_notification' => now(),
            ]);

            return $notification->id_notification;
        });

        $emailNotifications->sendSystemNotification(
            $targetUsers,
            $validated['titre'],
            $validated['message'],
            $validated['type'] ?? 'systeme',
            $validated['related_url'] ?? null
        );

        $notifications = Notification::with('utilisateur')
            ->whereIn('id_notification', $createdIds)
            ->orderByDesc('date_notification')
            ->get();

        return response()->json([
            'success' => true,
            'message' => 'Notification ajoutee avec succes',
            'data' => [
                'created' => $notifications->count(),
                'items' => $notifications->load('utilisateur'),
            ],
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $user = $request->user();
        $notification = Notification::with('utilisateur')->find($id);

        if (!$notification) {
            return response()->json(['success' => false, 'message' => 'Notification introuvable'], 404);
        }

        if (!$user->hasRole('admin') && $notification->id_utilisateur !== $user->id) {
            return response()->json(['success' => false, 'message' => 'Acces refuse'], 403);
        }

        if (!$notification->lu) {
            $notification->update([
                'lu' => true,
                'read_at' => now(),
            ]);
        }

        return response()->json(['success' => true, 'data' => $notification->fresh('utilisateur')], 200);
    }

    public function update(Request $request, string $id)
    {
        $user = $request->user();
        $notification = Notification::find($id);

        if (!$notification) {
            return response()->json(['success' => false, 'message' => 'Notification introuvable'], 404);
        }

        if (!$user->hasRole('admin')) {
            return response()->json(['success' => false, 'message' => 'Acces refuse'], 403);
        }

        $validated = $request->validate([
            'titre' => 'sometimes|string|max:255',
            'message' => 'sometimes|string',
            'lu' => 'sometimes|boolean',
        ]);

        if (array_key_exists('lu', $validated) && $validated['lu'] === true && !$notification->lu) {
            $validated['read_at'] = now();
        }

        if (array_key_exists('lu', $validated) && $validated['lu'] === false) {
            $validated['read_at'] = null;
        }

        $notification->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Notification mise a jour avec succes',
            'data' => $notification->fresh('utilisateur'),
        ], 200);
    }

    public function unreadCount(Request $request)
    {
        $user = $request->user();

        $query = Notification::query()->whereNull('read_at');

        if (!$user->hasRole('admin')) {
            $query->where('id_utilisateur', $user->id);
        }

        return response()->json(['success' => true, 'data' => ['count' => $query->count()]], 200);
    }

    public function readAll(Request $request)
    {
        $user = $request->user();

        $query = Notification::query()->whereNull('read_at');

        if (!$user->hasRole('admin')) {
            $query->where('id_utilisateur', $user->id);
        }

        $updated = $query->update([
            'lu' => true,
            'read_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => "{$updated} notification(s) marquee(s) comme lue(s)",
            'data' => ['updated' => $updated],
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        $user = $request->user();
        $notification = Notification::find($id);

        if (!$notification) {
            return response()->json(['success' => false, 'message' => 'Notification introuvable'], 404);
        }

        if (!$user->hasRole('admin')) {
            return response()->json(['success' => false, 'message' => 'Acces refuse'], 403);
        }

        $notification->delete();

        return response()->json(['success' => true, 'message' => 'Notification supprimee avec succes'], 200);
    }

    protected function buildNotificationMessage(array $validated): string
    {
        $message = $validated['message'];

        if (!empty($validated['type'])) {
            $message = '[' . $validated['type'] . '] ' . $message;
        }

        if (!empty($validated['related_url'])) {
            $message .= ' ' . $validated['related_url'];
        }

        return $message;
    }
}
