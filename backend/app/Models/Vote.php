<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Vote extends Model
{
    protected $primaryKey = 'id_vote';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'decision',
        'valeur_vote',
        'id_utilisateur',
        'id_reunion',
    ];

    public function utilisateur()
    {
        return $this->belongsTo(User::class, 'id_utilisateur');
    }

    public function reunion()
    {
        return $this->belongsTo(Reunion::class, 'id_reunion', 'id_reunion');
    }
}
