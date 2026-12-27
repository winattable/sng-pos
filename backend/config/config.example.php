<?php

declare(strict_types=1);

/**
 * Copy this file to config.php on ProFreeHost / Hostinger and replace secrets with production values.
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
    'smtp' => [
        // For Gmail: enable 2-Step Verification and generate a 16-char App Password
        'host' => getenv('SNG_SMTP_HOST') ?: 'smtp.gmail.com',
        'port' => (int) (getenv('SNG_SMTP_PORT') ?: 587),
        'encryption' => getenv('SNG_SMTP_ENCRYPTION') ?: 'tls', // 'tls' (587) or 'ssl' (465)
        'username' => getenv('SNG_SMTP_USER') ?: 'your-gmail@gmail.com',
        'password' => getenv('SNG_SMTP_PASS') ?: 'YOUR_GMAIL_APP_PASSWORD',
        'from_email' => getenv('SNG_SMTP_FROM') ?: 'your-gmail@gmail.com',
        'from_name' => getenv('SNG_SMTP_FROM_NAME') ?: 'SNG POS Security',
    ],
    'cors' => [
        'allowed_origins' => [
            'https://app.sngpos.in',
            'https://admin.sngpos.in',
            'https://hq.sngpos.in',
            'http://sng.unaux.com',
            'https://sng.unaux.com',
            'https://winattable.github.io',
            'http://localhost:5173',
            'http://localhost:4173',
        ],
    ],
];
