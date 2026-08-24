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
| GET BUDGETS
|--------------------------------------------------------------------------
| Also computes how much has actually been spent in that category
| during the budget's date range, so the UI can show progress.
*/

if ($method === "GET") {

    try {

        $stmt = $pdo->prepare("
            SELECT
                b.budget_id,
                b.category_id,
                c.name AS category_name,
                b.amount,
                b.start_date,
                b.end_date,
                COALESCE((
                    SELECT SUM(t.amount)
                    FROM transactions t
                    WHERE t.category_id = b.category_id
                    AND t.user_id = b.user_id
                    AND t.type = 'expense'
                    AND t.transaction_date BETWEEN b.start_date AND b.end_date
                ), 0) AS spent
            FROM budgets b
            LEFT JOIN categories c ON b.category_id = c.category_id
            WHERE b.user_id = ?
            ORDER BY b.start_date DESC, b.budget_id DESC
        ");

        $stmt->execute([$user_id]);

        $budgets = $stmt->fetchAll();

        echo json_encode([
            "success" => true,
            "budgets" => $budgets
        ]);

    } catch (PDOException $e) {

        http_response_code(500);

        echo json_encode([
            "success" => false,
            "message" => "Unable to load budgets."
        ]);
    }

    exit;
}


/*
|--------------------------------------------------------------------------
| POST - CREATE BUDGET
|--------------------------------------------------------------------------
*/

if ($method === "POST") {

    $data = json_decode(file_get_contents("php://input"), true);

    $category_id = $data["category_id"] ?? "";
    $amount = $data["amount"] ?? "";
    $start_date = $data["start_date"] ?? "";
    $end_date = $data["end_date"] ?? "";

    if (
        empty($category_id) ||
        empty($amount) ||
        empty($start_date) ||
        empty($end_date)
    ) {
        http_response_code(400);

        echo json_encode([
            "success" => false,
            "message" => "Please fill in all required fields."
        ]);

        exit;
    }

    if (!is_numeric($amount) || $amount <= 0) {

        http_response_code(400);

        echo json_encode([
            "success" => false,
            "message" => "Amount must be greater than zero."
        ]);

        exit;
    }

    if (strtotime($end_date) < strtotime($start_date)) {

        http_response_code(400);

        echo json_encode([
            "success" => false,
            "message" => "End date cannot be before start date."
        ]);

        exit;
    }

    try {

        // Verify category belongs to this user

        $checkCategory = $pdo->prepare("
            SELECT category_id
            FROM categories
            WHERE category_id = ?
            AND user_id = ?
            AND status = 'active'
        ");

        $checkCategory->execute([$category_id, $user_id]);

        if ($checkCategory->rowCount() === 0) {

            http_response_code(400);

            echo json_encode([
                "success" => false,
                "message" => "Invalid category."
            ]);

            exit;
        }

        $stmt = $pdo->prepare("
            INSERT INTO budgets
            (user_id, category_id, amount, start_date, end_date)
            VALUES (?, ?, ?, ?, ?)
        ");

        $stmt->execute([
            $user_id,
            $category_id,
            $amount,
            $start_date,
            $end_date
        ]);

        echo json_encode([
            "success" => true,
            "message" => "Budget created successfully",
            "budget_id" => $pdo->lastInsertId()
        ]);

    } catch (PDOException $e) {

        http_response_code(500);

        echo json_encode([
            "success" => false,
            "message" => "Failed to create budget."
        ]);
    }

    exit;
}


http_response_code(405);

echo json_encode([
    "success" => false,
    "message" => "Method not allowed"
]);
