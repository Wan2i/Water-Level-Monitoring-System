<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AlertLog extends Model
{
    protected $table = 'alert_logs';

    protected $primaryKey = 'al_id';

    public $timestamps = false;

    protected $fillable = [
        'device_id',
        'reading_id',
        'severity_id',
        'water_level',
        'triggered_at',
    ];

    protected function casts(): array
    {
        return [
            'water_level' => 'decimal:2',
            'triggered_at' => 'datetime',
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

    public function sensorReading(): BelongsTo
    {
        return $this->belongsTo(
            SensorReading::class,
            'reading_id',
            'sr_id'
        );
    }

    public function severity(): BelongsTo
    {
        return $this->belongsTo(
            Severity::class,
            'severity_id',
            'severity_id'
        );
    }
}
