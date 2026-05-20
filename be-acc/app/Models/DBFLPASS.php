<?php

namespace App\Models;

use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Database\Eloquent\Model;
use PHPOpenSourceSaver\JWTAuth\Contracts\JWTSubject;

class DBFLPASS extends Model implements Authenticatable, JWTSubject
{
    protected $table = 'DBFLPASS';

    protected $connection = 'sqlsrv';

    protected $primaryKey = 'USERID';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = [
        'USERID',
        'UID2',
    ];

    protected $hidden = [
        'UID2',
    ];

    // Authenticatable methods
    public function getAuthIdentifierName()
    {
        return 'USERID';
    }

    public function getAuthIdentifier()
    {
        return $this->{$this->getAuthIdentifierName()};
    }

    public function getAuthPassword()
    {
        return $this->UID2;
    }

    public function getAuthPasswordName()
    {
        return 'UID2';
    }

    public function getRememberToken()
    {
        return null;
    }

    public function setRememberToken($value)
    {
        // Not used
    }

    public function getRememberTokenName()
    {
        return 'remember_token';
    }

    // JWTSubject methods
    public function getJWTIdentifier()
    {
        return $this->getKey();
    }

    public function getJWTCustomClaims()
    {
        return [
            'userid' => $this->USERID,
            'kodeBag' => $this->KODEBAG ?? null,
        ];
    }
}