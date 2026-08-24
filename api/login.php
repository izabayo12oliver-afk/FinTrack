<?php

require_once "../db.php";

header("Content-Type: application/json");

session_start();

if ($_SERVER["REQUEST_METHOD"] !== "POST") {

    echo json_encode([
        "success" => false,
        "message" => "Invalid request method."
    ]);

    exit;
}


// Get login information

$email = trim($_POST["email"] ?? "");
$password = $_POST["password"] ?? "";


// Validate fields

if ($email === "" || $password === "") {

    echo json_encode([
        "success" => false,
        "message" => "Email and password are required."
    ]);

    exit;
}


try {

    // Find user by email

    $stmt = $pdo->prepare(
        "SELECT user_id, full_name, email, password_hash
         FROM users
         WHERE email = ?"
    );

    $stmt->execute([$email]);

    $user = $stmt->fetch(PDO::FETCH_ASSOC);


    // Check if user exists

    if (!$user) {

        echo json_encode([
            "success" => false,
            "message" => "Invalid email or password."
        ]);

        exit;
    }


    // Verify password

    if (!password_verify($password, $user["password_hash"])) {

        echo json_encode([
            "success" => false,
            "message" => "Invalid email or password."
        ]);

        exit;
    }


    // Create PHP session

    $_SESSION["user_id"] = $user["user_id"];
    $_SESSION["full_name"] = $user["full_name"];
    $_SESSION["email"] = $user["email"];


    // Login successful

    echo json_encode([
        "success" => true,
        "message" => "Login successful.",
        "user" => [
            "user_id" => $user["user_id"],
            "full_name" => $user["full_name"],
            "email" => $user["email"]
        ]
    ]);

} catch (PDOException $e) {

    echo json_encode([
        "success" => false,
        "message" => "Login failed."
    ]);
}
?>