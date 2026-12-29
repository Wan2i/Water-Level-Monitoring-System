<?php

namespace Tests\Feature;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class DeviceEndpointsTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Schema::create('install_type', function (Blueprint $table) {
            $table->increments('installation_id');
            $table->string('type');
        });

        Schema::create('devices', function (Blueprint $table) {
            $table->increments('device_id');
            $table->string('name');
            $table->string('location_name')->nullable();
            $table->timestamp('last_seen')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('installation_id')->nullable();
        });

        Schema::create('rain_condition', function (Blueprint $table) {
            $table->increments('rain_condition_id');
            $table->string('description');
        });

        Schema::create('measurement_status', function (Blueprint $table) {
            $table->increments('ms_id');
            $table->string('status');
        });

        Schema::create('sensor_reading', function (Blueprint $table) {
            $table->increments('sr_id');
            $table->unsignedInteger('device_id');
            $table->decimal('distance', 8, 2);
            $table->decimal('water_level', 8, 2);
            $table->decimal('water_level_percent', 8, 2);
            $table->decimal('rain_sensor_value', 8, 2);
            $table->unsignedInteger('rc_id')->nullable();
            $table->unsignedInteger('measurement_id')->nullable();
            $table->timestamp('recorded_at');
            $table->timestamp('received_at');
        });
    }

    public function test_device_routes_return_latest_reading_and_recent_summary(): void
    {
        DB::table('devices')->insert([
            [
                'device_id' => 1,
                'name' => 'Reservoir sensor',
                'location_name' => 'North reservoir',
                'last_seen' => now(),
                'is_active' => true,
            ],
            [
                'device_id' => 2,
                'name' => 'Empty sensor',
                'location_name' => null,
                'last_seen' => null,
                'is_active' => true,
            ],
        ]);

        DB::table('sensor_reading')->insert([
            [
                'device_id' => 1,
                'distance' => 20,
                'water_level' => 15,
                'water_level_percent' => 25,
                'rain_sensor_value' => 4500,
                'recorded_at' => now()->subDays(2),
                'received_at' => now()->subDays(2),
            ],
            [
                'device_id' => 1,
                'distance' => 18,
                'water_level' => 17.5,
                'water_level_percent' => 30,
                'rain_sensor_value' => 4500,
                'recorded_at' => now()->subHour(),
                'received_at' => now()->subHour(),
            ],
        ]);

        $this->getJson('/api/devices')
            ->assertOk()
            ->assertJsonPath('data.0.id', 2)
            ->assertJsonPath('data.0.latest_reading', null)
            ->assertJsonPath('data.1.latest_reading.water_level', 17.5);

        $this->getJson('/api/devices/1')
            ->assertOk()
            ->assertJsonPath('data.latest_reading.water_level', 17.5);

        $this->getJson('/api/devices/2')
            ->assertOk()
            ->assertJsonPath('data.latest_reading', null);

        $this->getJson('/api/devices/1/summary')
            ->assertOk()
            ->assertJsonPath('data.reading_count', 1)
            ->assertJsonPath('data.average_water_level', 17.5)
            ->assertJsonPath('data.minimum_water_level', 17.5)
            ->assertJsonPath('data.maximum_water_level', 17.5);
    }
}
