<?php

// ============================================================
// FINTRACK - UPDATE PROFILE API
// ============================================================

session_start();

header("Content-Type: application/json");

require_once "../db.php";

if (!isset($_SESSION["user_id"])) {

    http_response_code(401);

    echo json_encode([
        "success" => false,
        "message" => "Not logged in."
    ]);

    exit;
}

$user_id = (int) $_SESSION["user_id"];

if ($_SERVER["REQUEST_METHOD"] !== "POST") {

    http_response_code(405);

    echo json_encode([
        "success" => false,
        "message" => "Invalid request method."
    ]);

    exit;
}

// ------------------------------------------------------------
// READ INPUT (dashboard.js sends this as JSON)
// ------------------------------------------------------------

$data = json_decode(file_get_contents("php://input"), true);

$full_name = trim($data["full_name"] ?? "");
$email = trim($data["email"] ?? "");
$phone = trim($data["phone"] ?? "");

if ($full_name === "" || $email === "") {

    echo json_encode([
        "success" => false,
        "message" => "Full name and email are required."
    ]);

    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {

    echo json_encode([
        "success" => false,
        "message" => "Please enter a valid email address."
    ]);

    exit;
}

try {

    // --------------------------------------------------------
    // MAKE SURE THIS EMAIL ISN'T ALREADY USED BY SOMEONE ELSE
    // --------------------------------------------------------

    $check = $pdo->prepare("
        SELECT user_id
        FROM users
        WHERE email = ?
        AND user_id != ?
    ");

    $check->execute([$email, $user_id]);

    if ($check->fetch()) {

        echo json_encode([
            "success" => false,
            "message" => "That email is already in use by another account."
        ]);

        exit;
    }

    // --------------------------------------------------------
    // UPDATE PROFILE
    // --------------------------------------------------------

    $stmt = $pdo->prepare("
        UPDATE users
        SET full_name = ?,
            email = ?,
            phone = ?
        WHERE user_id = ?
    ");

    $stmt->execute([
        $full_name,
        $email,
        $phone !== "" ? $phone : null,
        $user_id
    ]);

    // Keep the session in sync with the new values

    $_SESSION["full_name"] = $full_name;
    $_SESSION["email"] = $email;

    echo json_encode([
        "success" => true,
        "message" => "Profile updated successfully.",
        "user" => [
            "user_id" => $user_id,
            "full_name" => $full_name,
            "email" => $email,
            "phone" => $phone
        ]
    ]);

} catch (PDOException $e) {

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Failed to update profile."
    ]);
}
