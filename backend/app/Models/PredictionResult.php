<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PredictionResult extends Model
{
    protected $table = 'prediction_result';

    protected $primaryKey = 'prediction_id';

    public $timestamps = false;

    protected $fillable = [
        'device_id',
        'predicted_water_level',
        'predicted_time',
        'predicted_risk',
        'generated_at',
    ];

    protected function casts(): array
    {
        return [
            'predicted_water_level' => 'decimal:2',
            'predicted_time' => 'datetime',
            'generated_at' => 'datetime',
        ];
    }

    public function device(): BelongsTo
    {
        return $this->belongsTo(
            Device::class,
            'device_id',
            'device_id'
        );
    }
}
