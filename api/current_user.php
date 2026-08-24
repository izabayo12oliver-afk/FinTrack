<?php

require_once "../db.php";

header("Content-Type: application/json");

session_start();


// Check if user is logged in

if (!isset($_SESSION["user_id"])) {

    echo json_encode([
        "success" => false,
        "message" => "Not logged in."
    ]);

    exit;
}


try {

    $user_id = $_SESSION["user_id"];


    // Get current user from database

    $stmt = $pdo->prepare(
        "SELECT user_id, full_name, email, phone
         FROM users
         WHERE user_id = ?"
    );

    $stmt->execute([$user_id]);

    $user = $stmt->fetch(PDO::FETCH_ASSOC);


    if (!$user) {

        echo json_encode([
            "success" => false,
            "message" => "User not found."
        ]);

        exit;
    }


    echo json_encode([
        "success" => true,
        "user" => $user
    ]);

} catch (PDOException $e) {

    echo json_encode([
        "success" => false,
        "message" => "Unable to get user information."
    ]);
}
?>