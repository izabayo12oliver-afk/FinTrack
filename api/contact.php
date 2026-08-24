<?php

header('Content-Type: application/json');

require_once __DIR__ . '/../db.php';

$name    = trim($_POST['name'] ?? '');
$email   = trim($_POST['email'] ?? '');
$subject = trim($_POST['subject'] ?? '');
$message = trim($_POST['message'] ?? '');

if ($name === '' || $email === '' || $message === '') {
    echo json_encode(['success' => false, 'message' => 'Please fill in your name, email, and message.']);
    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    echo json_encode(['success' => false, 'message' => 'Enter a valid email address.']);
    exit;
}

try {

    $stmt = $pdo->prepare(
        "INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)"
    );

    $stmt->execute([$name, $email, $subject, $message]);

    echo json_encode(['success' => true]);

} catch (PDOException $e) {

    echo json_encode(['success' => false, 'message' => 'Something went wrong. Please try again later.']);
}
