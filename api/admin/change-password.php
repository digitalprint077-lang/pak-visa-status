<?php
require dirname(__DIR__) . '/config.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_out(['error' => 'Method not allowed'], 405);
}

$body = read_json_body();
$current = (string) ($body['currentPassword'] ?? '');
$newPass = (string) ($body['newPassword'] ?? '');
$confirm = (string) ($body['confirmPassword'] ?? '');

if ($current === '' || $newPass === '' || $confirm === '') {
    json_out(['error' => 'All password fields are required'], 400);
}

if (strlen($newPass) < 6) {
    json_out(['error' => 'New password must be at least 6 characters'], 400);
}

if ($newPass !== $confirm) {
    json_out(['error' => 'New password and confirmation do not match'], 400);
}

$admin = read_admin();
if (!verify_admin_password($current, $admin)) {
    json_out(['error' => 'Current password is incorrect'], 401);
}

$admin['passwordHash'] = hash_admin_password($newPass);
write_admin($admin);

json_out(['ok' => true, 'message' => 'Password updated successfully']);
