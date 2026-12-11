<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Severity extends Model
{
    protected $table = 'severity';

    protected $primaryKey = 'severity_id';

    public $timestamps = false;

    protected $fillable = [
        'description',
    ];

    public function alertLogs(): HasMany
    {
        return $this->hasMany(
            AlertLog::class,
            'severity_id',
            'severity_id'
        );
    }
}
