<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Device extends Model
{
    protected $table = 'devices';

    protected $primaryKey = 'device_id';

    public $timestamps = false;

    protected $fillable = [
        'name',
        'location_name',
        'last_seen',
        'is_active',
        'installation_id',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'last_seen' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    // Relationships

    public function installType(): BelongsTo
    {
        return $this->belongsTo(
            InstallType::class,
            'installation_id',
            'installation_id'
        );
    }

    public function sensorReadings(): HasMany
    {
        return $this->hasMany(
            SensorReading::class,
            'device_id',
            'device_id'
        );
    }

    public function latestReading(): HasOne
    {
        return $this->hasOne(
            SensorReading::class,
            'device_id',
            'device_id'
        )->latestOfMany('recorded_at');
    }

    public function alertLogs(): HasMany
    {
        return $this->hasMany(
            AlertLog::class,
            'device_id',
            'device_id'
        );
    }

    public function predictionResults(): HasMany
    {
        return $this->hasMany(
            PredictionResult::class,
            'device_id',
            'device_id'
        );
    }
}
