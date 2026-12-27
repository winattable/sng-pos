<?php

declare(strict_types=1);

/**
 * Copy this file to config.php on Hostinger and replace secrets with production values.
 */
return [
    'db' => [
        'host' => getenv('SNG_DB_HOST') ?: '127.0.0.1',
        'port' => (int) (getenv('SNG_DB_PORT') ?: 3306),
        'name' => getenv('SNG_DB_NAME') ?: 'sng_pos',
        'user' => getenv('SNG_DB_USER') ?: 'root',
        'pass' => getenv('SNG_DB_PASS') ?: '',
        'charset' => 'utf8mb4',
    ],
    'jwt' => [
        'secret' => getenv('SNG_JWT_SECRET') ?: 'CHANGE_THIS_TO_A_64_CHAR_RANDOM_HEX_SECRET_IN_PRODUCTION',
        'access_ttl_seconds' => 900,       // 15 minutes
        'refresh_ttl_seconds' => 2592000,  // 30 days
        'issuer' => 'api.sngpos.in',
    ],
    'cors' => [
        'allowed_origins' => [
            'https://app.sngpos.in',
            'https://admin.sngpos.in',
            'https://hq.sngpos.in',
            'http://localhost:5173',
            'http://localhost:4173',
        ],
    ],
];
