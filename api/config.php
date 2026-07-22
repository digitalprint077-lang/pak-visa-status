<?php
/**
 * Shared config for Pak Visa PHP API (shared hosting).
 * Change ADMIN_USER / ADMIN_PASS before going live.
 */
declare(strict_types=1);

session_start();

header('Content-Type: application/json; charset=utf-8');

define('ROOT_DIR', dirname(__DIR__));
define('DATA_FILE', ROOT_DIR . DIRECTORY_SEPARATOR . 'data' . DIRECTORY_SEPARATOR . 'visas.json');
define('ADMIN_FILE', ROOT_DIR . DIRECTORY_SEPARATOR . 'data' . DIRECTORY_SEPARATOR . 'admin.json');
define('UPLOAD_DIR', ROOT_DIR . DIRECTORY_SEPARATOR . 'uploads');

define('DEFAULT_ADMIN_USER', getenv('ADMIN_USER') ?: 'admin');
define('DEFAULT_ADMIN_PASS', getenv('ADMIN_PASS') ?: 'admin123');

if (!is_dir(UPLOAD_DIR)) {
    @mkdir(UPLOAD_DIR, 0755, true);
}

function hash_admin_password(string $password): string
{
    return hash('sha256', $password);
}

function read_admin(): array
{
    if (!is_file(ADMIN_FILE)) {
        $admin = [
            'username' => DEFAULT_ADMIN_USER,
            'passwordHash' => hash_admin_password(DEFAULT_ADMIN_PASS),
        ];
        write_admin($admin);
        return $admin;
    }
    $raw = file_get_contents(ADMIN_FILE);
    $data = json_decode($raw ?: '{}', true);
    if (!is_array($data) || empty($data['username']) || empty($data['passwordHash'])) {
        $admin = [
            'username' => DEFAULT_ADMIN_USER,
            'passwordHash' => hash_admin_password(DEFAULT_ADMIN_PASS),
        ];
        write_admin($admin);
        return $admin;
    }
    return $data;
}

function write_admin(array $admin): void
{
    $dir = dirname(ADMIN_FILE);
    if (!is_dir($dir)) {
        mkdir($dir, 0755, true);
    }
    file_put_contents(
        ADMIN_FILE,
        json_encode($admin, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE),
        LOCK_EX
    );
}

function verify_admin_password(string $password, ?array $admin = null): bool
{
    $admin = $admin ?? read_admin();
    $hash = (string) ($admin['passwordHash'] ?? '');
    return hash_equals($hash, hash_admin_password($password));
}

function json_out($data, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($data);
    exit;
}

function read_visas(): array
{
    if (!is_file(DATA_FILE)) {
        return [];
    }
    $raw = file_get_contents(DATA_FILE);
    $data = json_decode($raw ?: '[]', true);
    return is_array($data) ? $data : [];
}

function write_visas(array $list): void
{
    $dir = dirname(DATA_FILE);
    if (!is_dir($dir)) {
        mkdir($dir, 0755, true);
    }
    file_put_contents(
        DATA_FILE,
        json_encode(array_values($list), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE),
        LOCK_EX
    );
}

function find_visa(string $query): ?array
{
    $q = strtolower(trim($query));
    if ($q === '') {
        return null;
    }
    foreach (read_visas() as $row) {
        if (
            strtolower((string) ($row['referenceNumber'] ?? '')) === $q ||
            strtolower((string) ($row['passportNo'] ?? '')) === $q
        ) {
            return $row;
        }
    }
    return null;
}

function require_admin(): void
{
    if (empty($_SESSION['pakvisa_admin'])) {
        json_out(['error' => 'Unauthorized'], 401);
    }
}

function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if (!$raw) {
        return [];
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function new_id(): string
{
    return bin2hex(random_bytes(8));
}

function save_photo_upload(string $field = 'photo'): ?string
{
    if (empty($_FILES[$field]) || !is_uploaded_file($_FILES[$field]['tmp_name'])) {
        return null;
    }
    $file = $_FILES[$field];
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        json_out(['error' => 'Photo upload failed'], 400);
    }
    if (($file['size'] ?? 0) > 5 * 1024 * 1024) {
        json_out(['error' => 'Photo must be under 5MB'], 400);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($file['tmp_name']);
    $map = [
        'image/jpeg' => '.jpg',
        'image/png' => '.png',
        'image/webp' => '.webp',
        'image/gif' => '.gif',
    ];
    if (!isset($map[$mime])) {
        json_out(['error' => 'Only image uploads are allowed'], 400);
    }

    $name = time() . '-' . bin2hex(random_bytes(4)) . $map[$mime];
    $dest = UPLOAD_DIR . DIRECTORY_SEPARATOR . $name;
    if (!move_uploaded_file($file['tmp_name'], $dest)) {
        json_out(['error' => 'Could not save photo'], 500);
    }
    return '/uploads/' . $name;
}
