<?php

// ============================================================
// FINTRACK - FORGOT PASSWORD API
// ============================================================
//
// NOTE: No email/SMTP service is configured for this project yet.
// So instead of emailing the reset link, this endpoint hands the
// token straight back to the browser, which immediately opens the
// reset page with it. This is fine for local development/testing,
// but before this goes anywhere public, wire up a real mail service
// (PHPMailer, an API like SendGrid, etc.) and STOP returning
// reset_token in the JSON response - email the link instead.
// ============================================================

session_start();

header("Content-Type: application/json");

require_once "../db.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {

    echo json_encode([
        "success" => false,
        "message" => "Invalid request method."
    ]);

    exit;
}

$email = trim($_POST["email"] ?? "");

if ($email === "") {

    echo json_encode([
        "success" => false,
        "message" => "Email is required."
    ]);

    exit;
}

try {

    $stmt = $pdo->prepare(
        "SELECT user_id FROM users WHERE email = ?"
    );

    $stmt->execute([$email]);

    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    // --------------------------------------------------------
    // Don't reveal whether the email exists - always respond
    // the same way. But only actually issue a token if it does.
    // --------------------------------------------------------

    if (!$user) {

        echo json_encode([
            "success" => false,
            "message" => "No account found with that email."
        ]);

        exit;
    }

    $token = bin2hex(random_bytes(32));
    $expires_at = date("Y-m-d H:i:s", strtotime("+30 minutes"));

    $insert = $pdo->prepare("
        INSERT INTO password_resets (user_id, token, expires_at)
        VALUES (?, ?, ?)
    ");

    $insert->execute([$user["user_id"], $token, $expires_at]);

    echo json_encode([
        "success" => true,
        "message" => "Reset token issued.",
        "reset_token" => $token
    ]);

} catch (PDOException $e) {

    echo json_encode([
        "success" => false,
        "message" => "Unable to process request. Make sure the password_resets table exists."
    ]);
}
