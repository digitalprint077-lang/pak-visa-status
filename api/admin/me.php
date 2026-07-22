<?php
require dirname(__DIR__) . '/config.php';
require_admin();

$admin = read_admin();
json_out(['username' => $admin['username'] ?? DEFAULT_ADMIN_USER]);
