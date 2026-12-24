<?php

namespace App\Services;

/**
 * Pure decision logic. No database, no HTTP. Trivial to unit test.
 */
final class ReadingClassifier
{
    /** @return string|null  Dry | Light Rain | Heavy Rain, or null if out of sensor range */
    public function rainCondition(float $value): ?string
    {
        $c = config('water.rain');

        if ($value < $c['valid_min'] || $value > $c['valid_max']) {
            return null;
        }

        // Compare against lower bounds only, so no value can fall into a gap
        // (the old integer ranges lost 3799.5 and 1999.5).
        return match (true) {
            $value >= $c['dry_min']   => 'Dry',
            $value >= $c['light_min'] => 'Light Rain',
            default                   => 'Heavy Rain',
        };
    }

    /** @return string  Normal | Warning | Critical */
    public function measurementStatus(float $waterLevelPercent): string
    {
        $c = config('water.level');

        return match (true) {
            $waterLevelPercent >= $c['critical_percent'] => 'Critical',
            $waterLevelPercent >= $c['warning_percent']  => 'Warning',
            default                                      => 'Normal',
        };
    }
}
