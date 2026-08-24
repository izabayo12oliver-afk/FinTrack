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

try {

    /*
    |------------------------------------------------------------------
    | TOTAL INCOME
    |------------------------------------------------------------------
    */

    $stmt = $pdo->prepare("
        SELECT COALESCE(SUM(amount), 0) AS total_income
        FROM transactions
        WHERE user_id = ? AND type = 'income'
    ");
    $stmt->execute([$user_id]);
    $total_income = (float) $stmt->fetch()['total_income'];

    /*
    |------------------------------------------------------------------
    | TOTAL EXPENSES
    |------------------------------------------------------------------
    */

    $stmt = $pdo->prepare("
        SELECT COALESCE(SUM(amount), 0) AS total_expenses
        FROM transactions
        WHERE user_id = ? AND type = 'expense'
    ");
    $stmt->execute([$user_id]);
    $total_expenses = (float) $stmt->fetch()['total_expenses'];

    /*
    |------------------------------------------------------------------
    | NET PROFIT
    |------------------------------------------------------------------
    */

    $net_profit = $total_income - $total_expenses;

    /*
    |------------------------------------------------------------------
    | TRANSACTION COUNT
    |------------------------------------------------------------------
    */

    $stmt = $pdo->prepare("
        SELECT COUNT(*) AS total_transactions
        FROM transactions
        WHERE user_id = ?
    ");
    $stmt->execute([$user_id]);
    $total_transactions = (int) $stmt->fetch()['total_transactions'];

    /*
    |------------------------------------------------------------------
    | RECENT TRANSACTIONS (last 5)
    |------------------------------------------------------------------
    */

    $stmt = $pdo->prepare("
        SELECT
            t.transaction_id,
            t.amount,
            t.type,
            t.description,
            t.transaction_date,
            c.name AS category_name,
            p.name AS payment_method_name
        FROM transactions t
        LEFT JOIN categories c ON t.category_id = c.category_id
        LEFT JOIN payment_methods p ON t.payment_method_id = p.payment_method_id
        WHERE t.user_id = ?
        ORDER BY t.transaction_date DESC, t.transaction_id DESC
        LIMIT 5
    ");
    $stmt->execute([$user_id]);
    $recent_transactions = $stmt->fetchAll();

    /*
    |------------------------------------------------------------------
    | EXPENSES BY CATEGORY (for the category breakdown panel)
    |------------------------------------------------------------------
    */

    $stmt = $pdo->prepare("
        SELECT
            c.name AS category_name,
            SUM(t.amount) AS total
        FROM transactions t
        JOIN categories c ON t.category_id = c.category_id
        WHERE t.user_id = ? AND t.type = 'expense'
        GROUP BY c.category_id, c.name
        ORDER BY total DESC
    ");
    $stmt->execute([$user_id]);
    $expense_by_category = $stmt->fetchAll();

    /*
    |------------------------------------------------------------------
    | MONTHLY INCOME VS EXPENSE TREND (last 6 months, for the chart)
    |------------------------------------------------------------------
    */

    $stmt = $pdo->prepare("
        SELECT
            DATE_FORMAT(transaction_date, '%Y-%m') AS month,
            SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS income,
            SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS expenses
        FROM transactions
        WHERE user_id = ?
        AND transaction_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
        GROUP BY month
        ORDER BY month ASC
    ");
    $stmt->execute([$user_id]);
    $monthly_trend = $stmt->fetchAll();

    echo json_encode([
        "success" => true,
        "stats" => [
            "total_income" => $total_income,
            "total_expenses" => $total_expenses,
            "net_profit" => $net_profit,
            "total_transactions" => $total_transactions
        ],
        "recent_transactions" => $recent_transactions,
        "expense_by_category" => $expense_by_category,
        "monthly_trend" => $monthly_trend
    ]);

} catch (PDOException $e) {

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Unable to load dashboard stats."
    ]);
}
