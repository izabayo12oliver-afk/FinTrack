<?php

require_once "db.php";

header("Content-Type: application/json");

if ($_SERVER["REQUEST_METHOD"] !== "POST") {

    echo json_encode([
        "success" => false,
        "message" => "Invalid request method."
    ]);

    exit;
}


// Get form values

$full_name = trim($_POST["full_name"] ?? "");
$email = trim($_POST["email"] ?? "");
$phone = trim($_POST["phone"] ?? "");
$password = $_POST["password"] ?? "";
$confirm_password = $_POST["confirm_password"] ?? "";
$terms = isset($_POST["terms"]);


// Check required fields

if ($full_name === "" || $email === "" || $password === "") {

    echo json_encode([
        "success" => false,
        "message" => "Please fill in all required fields."
    ]);

    exit;
}


// Validate email

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {

    echo json_encode([
        "success" => false,
        "message" => "Please enter a valid email address."
    ]);

    exit;
}


// Check password length

if (strlen($password) < 6) {

    echo json_encode([
        "success" => false,
        "message" => "Password must be at least 6 characters."
    ]);

    exit;
}


// Check password confirmation

if ($password !== $confirm_password) {

    echo json_encode([
        "success" => false,
        "message" => "Passwords do not match."
    ]);

    exit;
}


// Check Terms & Conditions

if (!$terms) {

    echo json_encode([
        "success" => false,
        "message" => "You must agree to the Terms & Conditions."
    ]);

    exit;
}


try {

    // Check whether email already exists

    $check = $pdo->prepare(
        "SELECT user_id FROM users WHERE email = ?"
    );

    $check->execute([$email]);

    if ($check->fetch()) {

        echo json_encode([
            "success" => false,
            "message" => "An account with this email already exists."
        ]);

        exit;
    }


    // Securely hash password

    $password_hash = password_hash(
        $password,
        PASSWORD_DEFAULT
    );


    // Insert user

    $sql = "
        INSERT INTO users
        (
            full_name,
            email,
            password_hash,
            phone
        )
        VALUES
        (?, ?, ?, ?)
    ";

    $stmt = $pdo->prepare($sql);

    $stmt->execute([
        $full_name,
        $email,
        $password_hash,
        $phone !== "" ? $phone : null
    ]);


    // Get the newly created user ID

    $user_id = $pdo->lastInsertId();


    // Send success response

    echo json_encode([
        "success" => true,
        "message" => "Registration successful!",
        "user_id" => $user_id
    ]);

} catch (PDOException $e) {

    echo json_encode([
        "success" => false,
        "message" => "Registration failed."
    ]);

}