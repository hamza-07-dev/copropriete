<?php

namespace App\Http\Controllers;

use App\Models\Role;
use Illuminate\Http\Request;

class RoleController extends Controller
{
    public function index()
    {
        $roles = Role::withCount('users')->get();

        return response()->json(['success' => true, 'data' => $roles], 200);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'nom_role' => 'required|string|max:255|unique:roles,nom_role',
        ]);

        $role = Role::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Rôle ajouté avec succès',
            'data'    => $role,
        ], 201);
    }

    public function show(string $id)
    {
        $role = Role::withCount('users')->findOrFail($id);

        return response()->json(['success' => true, 'data' => $role], 200);
    }

    public function update(Request $request, string $id)
    {
        $role = Role::findOrFail($id);

        $validated = $request->validate([
            'nom_role' => 'required|string|max:255|unique:roles,nom_role,' . $id . ',id_role',
        ]);

        $role->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Rôle modifié avec succès',
            'data'    => $role,
        ], 200);
    }

    public function destroy(string $id)
    {
        $role = Role::findOrFail($id);
        $role->delete();

        return response()->json(['success' => true, 'message' => 'Rôle supprimé avec succès'], 200);
    }
}
