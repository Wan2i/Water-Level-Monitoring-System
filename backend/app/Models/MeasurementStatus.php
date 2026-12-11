<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MeasurementStatus extends Model
{
    protected $table = 'measurement_status';

    protected $primaryKey = 'ms_id';

    public $timestamps = false;

    protected $fillable = [
        'status',
    ];

    public function sensorReadings(): HasMany
    {
        return $this->hasMany(
            SensorReading::class,
            'measurement_id',
            'ms_id'
        );
    }
}
