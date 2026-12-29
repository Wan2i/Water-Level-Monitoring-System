<?php

namespace Tests\Feature;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class AlertEndpointsTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Schema::create('devices', function (Blueprint $table) {
            $table->increments('device_id');
            $table->string('name');
            $table->string('location_name')->nullable();
        });

        Schema::create('severity', function (Blueprint $table) {
            $table->increments('severity_id');
            $table->string('description');
        });

        Schema::create('alert_logs', function (Blueprint $table) {
            $table->increments('al_id');
            $table->unsignedInteger('device_id');
            $table->unsignedInteger('reading_id')->nullable();
            $table->unsignedInteger('severity_id');
            $table->decimal('water_level', 8, 2);
            $table->timestamp('triggered_at');
        });

        Schema::create('alert_notifications', function (Blueprint $table) {
            $table->increments('id');
            $table->string('alert_id')->unique();
            $table->string('status')->default('pending');
        });
    }

    public function test_alert_history_filters_and_paginates_results(): void
    {
        DB::table('devices')->insert([
            'device_id' => 1,
            'name' => 'Lake monitor',
            'location_name' => 'North tank',
        ]);

        DB::table('severity')->insert([
            ['severity_id' => 1, 'description' => 'Critical'],
            ['severity_id' => 2, 'description' => 'Warning'],
        ]);

        DB::table('alert_logs')->insert([
            [
                'al_id' => 1,
                'device_id' => 1,
                'severity_id' => 1,
                'water_level' => 95,
                'triggered_at' => now()->subHour(),
            ],
            [
                'al_id' => 2,
                'device_id' => 1,
                'severity_id' => 1,
                'water_level' => 98,
                'triggered_at' => now()->subMinutes(20),
            ],
            [
                'al_id' => 3,
                'device_id' => 1,
                'severity_id' => 2,
                'water_level' => 80,
                'triggered_at' => now()->subMinutes(10),
            ],
        ]);

        $this->getJson('/api/alerts?search=North&severity=Critical&per_page=1&page=1')
            ->assertOk()
            ->assertJsonPath('data.0.id', 2)
            ->assertJsonPath('data.0.device_name', 'Lake monitor')
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('meta.last_page', 2);

        $this->getJson('/api/alerts?search=North&severity=Critical&per_page=1&page=2')
            ->assertOk()
            ->assertJsonPath('data.0.id', 1)
            ->assertJsonPath('meta.current_page', 2);
    }

    public function test_acknowledged_alert_count_excludes_sent_notifications_only(): void
    {
        DB::table('alert_logs')->insert([
            [
                'al_id' => 1,
                'device_id' => 1,
                'severity_id' => 1,
                'water_level' => 95,
                'triggered_at' => now()->subHour(),
            ],
            [
                'al_id' => 2,
                'device_id' => 1,
                'severity_id' => 1,
                'water_level' => 98,
                'triggered_at' => now()->subMinutes(20),
            ],
            [
                'al_id' => 3,
                'device_id' => 1,
                'severity_id' => 2,
                'water_level' => 80,
                'triggered_at' => now()->subMinutes(10),
            ],
        ]);

        DB::table('alert_notifications')->insert([
            ['alert_id' => '2', 'status' => 'sent'],
            ['alert_id' => '3', 'status' => 'failed'],
        ]);

        $this->getJson('/api/alert-notifications/acknowledged-count')
            ->assertOk()
            ->assertJsonPath('count', 2);
    }
}
