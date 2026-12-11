<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class InstallType extends Model
{
    protected $table = 'install_type';

    protected $primaryKey = 'installation_id';

    public $timestamps = false;

    protected $fillable = [
        'type',
    ];

    public function devices(): HasMany
    {
        return $this->hasMany(
            Device::class,
            'installation_id',
            'installation_id'
        );
    }
}
