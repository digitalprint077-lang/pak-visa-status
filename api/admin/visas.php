<?php
require dirname(__DIR__) . '/config.php';
require_admin();

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    json_out(read_visas());
}

if ($method === 'POST') {
    $action = $_POST['action'] ?? '';
    $id = trim((string) ($_POST['id'] ?? ''));

    if ($action === 'delete') {
        if ($id === '') {
            json_out(['error' => 'Missing id'], 400);
        }
        $list = read_visas();
        $next = array_values(array_filter($list, fn($r) => ($r['id'] ?? '') !== $id));
        if (count($next) === count($list)) {
            json_out(['error' => 'Record not found'], 404);
        }
        write_visas($next);
        json_out(['ok' => true]);
    }

    $referenceNumber = trim((string) ($_POST['referenceNumber'] ?? ''));
    $passportNo = trim((string) ($_POST['passportNo'] ?? ''));
    if ($referenceNumber === '' || $passportNo === '') {
        json_out(['error' => 'Reference number and passport number are required'], 400);
    }

    $list = read_visas();
    $photoPath = save_photo_upload('photo');

    $fields = [
        'referenceNumber' => $referenceNumber,
        'name' => trim((string) ($_POST['name'] ?? '')),
        'passportNo' => $passportNo,
        'passportCountry' => trim((string) ($_POST['passportCountry'] ?? '')),
        'visaCategory' => trim((string) ($_POST['visaCategory'] ?? '')),
        'visaSubCategory' => trim((string) ($_POST['visaSubCategory'] ?? '')),
        'applicationType' => trim((string) ($_POST['applicationType'] ?? '')),
        'stayingFacility' => trim((string) ($_POST['stayingFacility'] ?? '')),
        'visaStartDate' => trim((string) ($_POST['visaStartDate'] ?? '')),
        'visaEndDate' => trim((string) ($_POST['visaEndDate'] ?? '')),
        'visaDuration' => trim((string) ($_POST['visaDuration'] ?? '')),
    ];

    if ($action === 'update' || $id !== '') {
        $idx = null;
        foreach ($list as $i => $row) {
            if (($row['id'] ?? '') === $id) {
                $idx = $i;
                break;
            }
        }
        if ($idx === null) {
            json_out(['error' => 'Record not found'], 404);
        }

        foreach ($list as $i => $row) {
            if ($i === $idx) {
                continue;
            }
            if (
                strtolower((string) ($row['referenceNumber'] ?? '')) === strtolower($referenceNumber) ||
                strtolower((string) ($row['passportNo'] ?? '')) === strtolower($passportNo)
            ) {
                json_out(['error' => 'A record with this reference or passport number already exists'], 409);
            }
        }

        $updated = array_merge($list[$idx], $fields);
        if ($photoPath) {
            $updated['photo'] = $photoPath;
        }
        $list[$idx] = $updated;
        write_visas($list);
        json_out($updated);
    }

    // create
    foreach ($list as $row) {
        if (
            strtolower((string) ($row['referenceNumber'] ?? '')) === strtolower($referenceNumber) ||
            strtolower((string) ($row['passportNo'] ?? '')) === strtolower($passportNo)
        ) {
            json_out(['error' => 'A record with this reference or passport number already exists'], 409);
        }
    }

    $record = array_merge(
        ['id' => new_id()],
        $fields,
        ['photo' => $photoPath ?: '/images/applicant.svg']
    );
    $list[] = $record;
    write_visas($list);
    json_out($record, 201);
}

json_out(['error' => 'Method not allowed'], 405);
