<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SensorReading extends Model
{
    protected $table = 'sensor_reading';

    protected $primaryKey = 'sr_id';

    public $timestamps = false;

    protected $fillable = [
        'device_id',
        'distance',
        'water_level',
        'water_level_percent',
        'rain_sensor_value',
        'rc_id',
        'measurement_id',
        'recorded_at',
        'received_at',
    ];

    protected function casts(): array
    {
        return [
            'distance' => 'decimal:2',
            'water_level' => 'decimal:2',
            'water_level_percent' => 'decimal:2',
            'rain_sensor_value' => 'decimal:2',
            'recorded_at' => 'datetime',
            'received_at' => 'datetime',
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

    public function rainCondition(): BelongsTo
    {
        return $this->belongsTo(
            RainCondition::class,
            'rc_id',
            'rain_condition_id'
        );
    }

    public function measurementStatus(): BelongsTo
    {
        return $this->belongsTo(
            MeasurementStatus::class,
            'measurement_id',
            'ms_id'
        );
    }


    public function alertLogs(): HasMany
    {
        return $this->hasMany(
            AlertLog::class,
            'reading_id',
            'sr_id'
        );
    }
}
