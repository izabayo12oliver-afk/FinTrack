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
| GET - Get user's transactions
|--------------------------------------------------------------------------
*/

if ($method === "GET") {

    try {

        $stmt = $pdo->prepare("
            SELECT
                t.transaction_id,
                t.user_id,
                t.category_id,
                c.name AS category_name,
                t.type,
                t.amount,
                t.description,
                t.transaction_date,
                t.payment_method_id,
                p.name AS payment_method_name,
                t.reference,
                t.created_at
            FROM transactions t
            LEFT JOIN categories c ON t.category_id = c.category_id
            LEFT JOIN payment_methods p ON t.payment_method_id = p.payment_method_id
            WHERE t.user_id = ?
            ORDER BY t.transaction_date DESC, t.transaction_id DESC
        ");

        $stmt->execute([$user_id]);

        $transactions = $stmt->fetchAll();

        echo json_encode([
            "success" => true,
            "transactions" => $transactions
        ]);

    } catch (PDOException $e) {

        http_response_code(500);

        echo json_encode([
            "success" => false,
            "message" => "Unable to load transactions."
        ]);
    }

    exit;
}


/*
|--------------------------------------------------------------------------
| POST - Add transaction (JSON body)
|--------------------------------------------------------------------------
*/

if ($method === "POST") {

    $data = json_decode(file_get_contents("php://input"), true);

    $type = $data["type"] ?? "";
    $amount = $data["amount"] ?? 0;
    $category_id = $data["category_id"] ?? 0;
    $description = trim($data["description"] ?? "");
    $transaction_date = $data["transaction_date"] ?? "";
    $payment_method_id = $data["payment_method_id"] ?? 0;
    $reference = trim($data["reference"] ?? "");

    if (
        !in_array($type, ["income", "expense"]) ||
        !is_numeric($amount) ||
        $amount <= 0 ||
        !is_numeric($category_id) ||
        !is_numeric($payment_method_id) ||
        empty($description) ||
        empty($transaction_date)
    ) {
        http_response_code(400);

        echo json_encode([
            "success" => false,
            "message" => "Invalid transaction data"
        ]);

        exit;
    }

    try {

        /*
        | Verify category belongs to current user
        */

        $checkCategory = $pdo->prepare("
            SELECT category_id
            FROM categories
            WHERE category_id = ?
            AND user_id = ?
            AND type = ?
            AND status = 'active'
        ");

        $checkCategory->execute([$category_id, $user_id, $type]);

        if ($checkCategory->rowCount() === 0) {

            http_response_code(400);

            echo json_encode([
                "success" => false,
                "message" => "Invalid category"
            ]);

            exit;
        }

        /*
        | Verify payment method belongs to current user
        */

        $checkPayment = $pdo->prepare("
            SELECT payment_method_id
            FROM payment_methods
            WHERE payment_method_id = ?
            AND user_id = ?
            AND status = 'active'
        ");

        $checkPayment->execute([$payment_method_id, $user_id]);

        if ($checkPayment->rowCount() === 0) {

            http_response_code(400);

            echo json_encode([
                "success" => false,
                "message" => "Invalid payment method"
            ]);

            exit;
        }

        /*
        | Insert transaction
        */

        $stmt = $pdo->prepare("
            INSERT INTO transactions
            (
                user_id,
                category_id,
                type,
                amount,
                description,
                transaction_date,
                payment_method_id,
                reference
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ");

        $stmt->execute([
            $user_id,
            $category_id,
            $type,
            $amount,
            $description,
            $transaction_date,
            $payment_method_id,
            $reference !== "" ? $reference : null
        ]);

        echo json_encode([
            "success" => true,
            "message" => "Transaction added successfully",
            "transaction_id" => $pdo->lastInsertId()
        ]);

    } catch (PDOException $e) {

        http_response_code(500);

        echo json_encode([
            "success" => false,
            "message" => "Failed to add transaction"
        ]);
    }

    exit;
}


http_response_code(405);

echo json_encode([
    "success" => false,
    "message" => "Method not allowed"
]);
