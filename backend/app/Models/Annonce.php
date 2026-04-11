<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Annonce extends Model
{
    protected $primaryKey = 'id_annonce';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'titre',
        'contenu',
        'type',
        'date_publication',
        'date_debut',
        'date_fin',
        'date_event',
        'time_event',
        'location',
        'is_public',
        'id_immeuble',
        'id_utilisateur',
    ];

    protected $casts = [
        'date_publication' => 'date',
        'date_debut' => 'date',
        'date_fin' => 'date',
        'date_event' => 'date',
        'time_event' => 'datetime:H:i:s',
        'is_public' => 'boolean',
    ];

    public function immeuble()
    {
        return $this->belongsTo(Immeuble::class, 'id_immeuble', 'id_immeuble');
    }

    public function auteur()
    {
        return $this->belongsTo(User::class, 'id_utilisateur');
    }

    public function getTitleAttribute(): ?string
    {
        return $this->titre;
    }

    public function getContentAttribute(): ?string
    {
        return $this->contenu;
    }
}
