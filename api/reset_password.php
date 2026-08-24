<?php

// ============================================================
// FINTRACK - RESET PASSWORD API
// ============================================================

header("Content-Type: application/json");

require_once "../db.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {

    echo json_encode([
        "success" => false,
        "message" => "Invalid request method."
    ]);

    exit;
}

$data = json_decode(file_get_contents("php://input"), true);

$token = trim($data["token"] ?? "");
$new_password = $data["new_password"] ?? "";

if ($token === "" || $new_password === "") {

    echo json_encode([
        "success" => false,
        "message" => "Missing token or password."
    ]);

    exit;
}

if (strlen($new_password) < 6) {

    echo json_encode([
        "success" => false,
        "message" => "Password must be at least 6 characters."
    ]);

    exit;
}

try {

    $stmt = $pdo->prepare("
        SELECT reset_id, user_id, expires_at
        FROM password_resets
        WHERE token = ?
        LIMIT 1
    ");

    $stmt->execute([$token]);

    $reset = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$reset) {

        echo json_encode([
            "success" => false,
            "message" => "This reset link is invalid. Please request a new one."
        ]);

        exit;
    }

    if (strtotime($reset["expires_at"]) < time()) {

        // Clean up the expired token

        $pdo->prepare("DELETE FROM password_resets WHERE reset_id = ?")
            ->execute([$reset["reset_id"]]);

        echo json_encode([
            "success" => false,
            "message" => "This reset link has expired. Please request a new one."
        ]);

        exit;
    }

    $password_hash = password_hash($new_password, PASSWORD_DEFAULT);

    $update = $pdo->prepare("
        UPDATE users
        SET password_hash = ?
        WHERE user_id = ?
    ");

    $update->execute([$password_hash, $reset["user_id"]]);

    // Token is single-use - remove it (and any other pending
    // tokens for this user) now that the password has changed

    $pdo->prepare("DELETE FROM password_resets WHERE user_id = ?")
        ->execute([$reset["user_id"]]);

    echo json_encode([
        "success" => true,
        "message" => "Password updated successfully."
    ]);

} catch (PDOException $e) {

    echo json_encode([
        "success" => false,
        "message" => "Failed to reset password."
    ]);
}
