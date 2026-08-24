<?php
session_start();

header("Content-Type: application/json");

require_once "../db.php";

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);

    echo json_encode([
        "success" => false,
        "message" => "Not logged in"
    ]);

    exit;
}

$user_id = (int) $_SESSION['user_id'];

$method = $_SERVER['REQUEST_METHOD'];


/*
|--------------------------------------------------------------------------
| GET PAYMENT METHODS
|--------------------------------------------------------------------------
*/

if ($method === "GET") {

    try {

        $stmt = $pdo->prepare("
            SELECT
                payment_method_id,
                name,
                status,
                created_at
            FROM payment_methods
            WHERE user_id = ?
            ORDER BY name
        ");

        $stmt->execute([$user_id]);

        $payment_methods = $stmt->fetchAll();

        echo json_encode([
            "success" => true,
            "payment_methods" => $payment_methods
        ]);

    } catch (PDOException $e) {

        http_response_code(500);

        echo json_encode([
            "success" => false,
            "message" => "Unable to load payment methods."
        ]);
    }

    exit;
}


/*
|--------------------------------------------------------------------------
| POST PAYMENT METHOD
|--------------------------------------------------------------------------
*/

if ($method === "POST") {

    $data = json_decode(file_get_contents("php://input"), true);

    $name = trim($data["name"] ?? "");

    if (empty($name)) {

        http_response_code(400);

        echo json_encode([
            "success" => false,
            "message" => "Payment method name is required"
        ]);

        exit;
    }

    try {

        $stmt = $pdo->prepare("
            INSERT INTO payment_methods
            (user_id, name)
            VALUES (?, ?)
        ");

        $stmt->execute([$user_id, $name]);

        echo json_encode([
            "success" => true,
            "message" => "Payment method created successfully",
            "payment_method_id" => $pdo->lastInsertId()
        ]);

    } catch (PDOException $e) {

        http_response_code(500);

        echo json_encode([
            "success" => false,
            "message" => "Failed to create payment method"
        ]);
    }

    exit;
}


http_response_code(405);

echo json_encode([
    "success" => false,
    "message" => "Method not allowed"
]);
