<?php

namespace App\Http\Controllers;

use App\Models\Role;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password as PasswordRule;

class UserController extends Controller
{
    public function index(Request $request)
    {
        $query = User::with('role');

        if ($request->filled('role')) {
            $query->whereHas('role', fn ($q) => $q->where('nom_role', $request->get('role')));
        }

        $users = $query->paginate(200);

        return response()->json(['success' => true, 'data' => $users], 200);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name'     => 'required|string|max:255',
            'email'    => 'required|email|unique:users,email',
            'password' => ['required', PasswordRule::min(8)->letters()->numbers()],
            'id_role'  => 'required|exists:roles,id_role',
        ]);

        // Admin-created users get auto-verified if they hold a trusted role
        $role = Role::find($validated['id_role']);
        $autoVerified = $role && in_array($role->nom_role, User::trustedRoles());

        $user = User::create([
            'name'                => $validated['name'],
            'email'               => $validated['email'],
            'password'            => Hash::make($validated['password']),
            'id_role'             => $validated['id_role'],
            'email_verified_at'   => now(),
            'email_verification_status' => 'verified',
            'verification_status' => $autoVerified ? 'verified' : 'guest',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Utilisateur ajouté avec succès',
            'data'    => $user->load('role'),
        ], 201);
    }

    public function show(string $id)
    {
        $user = User::with('role')->findOrFail($id);

        return response()->json(['success' => true, 'data' => $user], 200);
    }

    public function update(Request $request, string $id)
    {
        $user = User::findOrFail($id);

        $validated = $request->validate([
            'name'     => 'required|string|max:255',
            'email'    => 'required|email|unique:users,email,' . $id,
            'id_role'  => 'required|exists:roles,id_role',
            'password' => ['nullable', PasswordRule::min(8)->letters()->numbers()],
        ]);

        $data = [
            'name'    => $validated['name'],
            'email'   => $validated['email'],
            'id_role' => $validated['id_role'],
        ];

        if (!empty($validated['password'])) {
            $data['password'] = Hash::make($validated['password']);
        }

        $user->update($data);

        return response()->json([
            'success' => true,
            'message' => 'Utilisateur modifié avec succès',
            'data'    => $user->load('role'),
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        $user = User::findOrFail($id);

        if ($user->id === $request->user()->id) {
            return response()->json([
                'success' => false,
                'message' => 'Vous ne pouvez pas supprimer votre propre compte.',
            ], 422);
        }

        if ($user->hasRole('admin')) {
            $adminCount = User::whereHas('role', fn($q) => $q->where('nom_role', 'admin'))->count();
            if ($adminCount <= 1) {
                return response()->json([
                    'success' => false,
                    'message' => 'Impossible de supprimer le dernier administrateur.',
                ], 422);
            }
        }

        $user->tokens()->delete();
        $user->delete();

        return response()->json(['success' => true, 'message' => 'Utilisateur supprimé avec succès'], 200);
    }
}
