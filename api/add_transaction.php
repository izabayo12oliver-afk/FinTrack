<?php

// ============================================================
// FINTRACK - ADD TRANSACTION API
// ============================================================

session_start();

header("Content-Type: application/json");

require_once "../db.php";

if (!isset($_SESSION["user_id"])) {

    echo json_encode([
        "success" => false,
        "message" => "User is not logged in."
    ]);

    exit;
}

$user_id = (int) $_SESSION["user_id"];

if ($_SERVER["REQUEST_METHOD"] !== "POST") {

    echo json_encode([
        "success" => false,
        "message" => "Invalid request method."
    ]);

    exit;
}

// ------------------------------------------------------------
// READ FORM DATA (dashboard.js submits this as FormData)
// ------------------------------------------------------------

$type = $_POST["type"] ?? "";
$amount = $_POST["amount"] ?? "";
$category_id = $_POST["category_id"] ?? "";
$description = trim($_POST["description"] ?? "");
$transaction_date = $_POST["transaction_date"] ?? "";
$payment_method_id = $_POST["payment_method_id"] ?? "";
$reference = trim($_POST["reference"] ?? "");

if (
    empty($type) ||
    empty($amount) ||
    empty($category_id) ||
    empty($description) ||
    empty($transaction_date) ||
    empty($payment_method_id)
) {

    echo json_encode([
        "success" => false,
        "message" => "Please fill in all required fields."
    ]);

    exit;
}

if ($type !== "income" && $type !== "expense") {

    echo json_encode([
        "success" => false,
        "message" => "Invalid transaction type."
    ]);

    exit;
}

if (!is_numeric($amount) || $amount <= 0) {

    echo json_encode([
        "success" => false,
        "message" => "Amount must be greater than zero."
    ]);

    exit;
}

$amount = (float) $amount;

try {

    // --------------------------------------------------------
    // VERIFY CATEGORY BELONGS TO CURRENT USER
    // --------------------------------------------------------

    $categoryCheck = $pdo->prepare("
        SELECT category_id
        FROM categories
        WHERE category_id = ?
        AND user_id = ?
        AND status = 'active'
        LIMIT 1
    ");

    $categoryCheck->execute([$category_id, $user_id]);

    if ($categoryCheck->rowCount() === 0) {

        echo json_encode([
            "success" => false,
            "message" => "Invalid category."
        ]);

        exit;
    }

    // --------------------------------------------------------
    // VERIFY PAYMENT METHOD BELONGS TO CURRENT USER
    // --------------------------------------------------------

    $paymentCheck = $pdo->prepare("
        SELECT payment_method_id
        FROM payment_methods
        WHERE payment_method_id = ?
        AND user_id = ?
        AND status = 'active'
        LIMIT 1
    ");

    $paymentCheck->execute([$payment_method_id, $user_id]);

    if ($paymentCheck->rowCount() === 0) {

        echo json_encode([
            "success" => false,
            "message" => "Invalid payment method."
        ]);

        exit;
    }

    // --------------------------------------------------------
    // INSERT TRANSACTION
    // --------------------------------------------------------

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
        "message" => "Transaction added successfully.",
        "transaction_id" => $pdo->lastInsertId()
    ]);

} catch (PDOException $e) {

    echo json_encode([
        "success" => false,
        "message" => "Failed to add transaction."
    ]);
}
