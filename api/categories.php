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
| GET CATEGORIES
|--------------------------------------------------------------------------
*/

if ($method === "GET") {

    try {

        $stmt = $pdo->prepare("
            SELECT
                category_id,
                name,
                type,
                status,
                created_at
            FROM categories
            WHERE user_id = ?
            ORDER BY type, name
        ");

        $stmt->execute([$user_id]);

        $categories = $stmt->fetchAll();

        echo json_encode([
            "success" => true,
            "categories" => $categories
        ]);

    } catch (PDOException $e) {

        http_response_code(500);

        echo json_encode([
            "success" => false,
            "message" => "Unable to load categories."
        ]);
    }

    exit;
}


/*
|--------------------------------------------------------------------------
| POST CATEGORY
|--------------------------------------------------------------------------
*/

if ($method === "POST") {

    $data = json_decode(file_get_contents("php://input"), true);

    $name = trim($data["name"] ?? "");
    $type = $data["type"] ?? "";

    if (
        empty($name) ||
        !in_array($type, ["income", "expense"])
    ) {
        http_response_code(400);

        echo json_encode([
            "success" => false,
            "message" => "Invalid category"
        ]);

        exit;
    }

    try {

        $stmt = $pdo->prepare("
            INSERT INTO categories
            (user_id, name, type)
            VALUES (?, ?, ?)
        ");

        $stmt->execute([$user_id, $name, $type]);

        echo json_encode([
            "success" => true,
            "message" => "Category created successfully",
            "category_id" => $pdo->lastInsertId()
        ]);

    } catch (PDOException $e) {

        http_response_code(500);

        echo json_encode([
            "success" => false,
            "message" => "Failed to create category"
        ]);
    }

    exit;
}


http_response_code(405);

echo json_encode([
    "success" => false,
    "message" => "Method not allowed"
]);
