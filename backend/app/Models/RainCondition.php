<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RainCondition extends Model
{
    protected $table = 'rain_condition';

    protected $primaryKey = 'rain_condition_id';

    public $timestamps = false;

    protected $fillable = [
        'description',
    ];

    public function sensorReadings(): HasMany
    {
        return $this->hasMany(
            SensorReading::class,
            'rc_id',
            'rain_condition_id'
        );
    }
}
