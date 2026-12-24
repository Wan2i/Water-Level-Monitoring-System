<?php

namespace App\Services;

use App\Models\AlertLog;
use App\Models\Device;
use App\Models\MeasurementStatus;
use App\Models\RainCondition;
use App\Models\SensorReading;
use App\Models\Severity;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

final class ReadingIngestService
{
    public function __construct(private readonly ReadingClassifier $classifier)
    {
    }

    /**
     * @param  array<string, mixed>  $data  Already validated by StoreSensorReadingRequest.
     */
    public function ingest(Device $device, array $data): SensorReading
    {
        $rainName = $this->classifier->rainCondition((float) $data['rain_sensor_value']);

        if ($rainName === null) {
            // Renders as a 422 JSON response automatically.
            throw ValidationException::withMessages([
                'rain_sensor_value' => 'Rain sensor reading is outside the valid range.',
            ]);
        }

        $statusName = $this->classifier->measurementStatus((float) $data['water_level_percent']);

        $rcId = RainCondition::where('description', $rainName)->value('rain_condition_id')
            ?? throw new RuntimeException("Seed row missing in rain_condition: {$rainName}");

        $msId = MeasurementStatus::where('status', $statusName)->value('ms_id')
            ?? throw new RuntimeException("Seed row missing in measurement_status: {$statusName}");

        // Reading, last_seen and alert succeed together or not at all.
        return DB::transaction(function () use ($device, $data, $rcId, $msId, $statusName) {
            $reading = SensorReading::create([
                'device_id'           => $device->device_id,
                'distance'            => $data['distance'],
                'water_level'         => $data['water_level'],
                'water_level_percent' => $data['water_level_percent'],
                'rain_sensor_value'   => $data['rain_sensor_value'],
                'rc_id'               => $rcId,
                'measurement_id'      => $msId,
                'recorded_at'         => $data['recorded_at'] ?? now(),
                'received_at'         => now(),
            ]);

            $device->update(['last_seen' => now()]);

            $this->raiseAlertIfNeeded($device, $reading, $statusName);

            return $reading;
        });
    }

    private function raiseAlertIfNeeded(Device $device, SensorReading $reading, string $statusName): void
    {
        if ($statusName === 'Normal') {
            return;
        }

        // Status names Warning and Critical match the severity seed values.
        $severityId = Severity::where('description', $statusName)->value('severity_id')
            ?? throw new RuntimeException("Seed row missing in severity: {$statusName}");

        // Without a cooldown a sensor reporting every few seconds would write
        // thousands of identical alerts.
        $recentlyAlerted = AlertLog::where('device_id', $device->device_id)
            ->where('severity_id', $severityId)
            ->where('triggered_at', '>=', now()->subMinutes(config('water.alert_cooldown_minutes')))
            ->exists();

        if ($recentlyAlerted) {
            return;
        }

        AlertLog::create([
            'device_id'    => $device->device_id,
            'reading_id'   => $reading->sr_id,   // created for this device a line above, so ownership is guaranteed
            'severity_id'  => $severityId,
            'water_level'  => $reading->water_level,
            'triggered_at' => now(),
        ]);
    }
}
