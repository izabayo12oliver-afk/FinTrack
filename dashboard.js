// ============================================================
// FINTRACK DASHBOARD
// ============================================================
// 1. Protect dashboard using PHP SESSION
// 2. Load current logged-in user
// 3. Sidebar navigation
// 4. Dashboard UI
// 5. Transaction filtering
// 6. Add transaction -> PHP -> MariaDB
// 7. Logout
// ============================================================


document.addEventListener("DOMContentLoaded", () => {

    // ========================================================
    // ELEMENTS
    // ========================================================

    const navLinks =
        document.querySelectorAll(
            ".dashboard-nav a[data-section]"
        );

    const dashboardSections =
        document.querySelectorAll(
            ".dashboard-section"
        );

    const overviewContent =
        document.getElementById(
            "overviewContent"
        );


    // ========================================================
    // CURRENT USER
    // ========================================================

    loadCurrentUser();
    loadDashboardStats();
    loadAllTransactions();
    loadCategoriesTable();
    loadPaymentMethods();
    loadBudgets();


    // ========================================================
    // FORMAT HELPERS
    // ========================================================

    function formatMoney(value) {

        const number = Number(value) || 0;

        return "$" + number.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function formatDate(dateString) {

        if (!dateString) return "";

        const date = new Date(dateString + "T00:00:00");

        if (isNaN(date)) return dateString;

        return date.toLocaleDateString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric"
        });
    }


    // ========================================================
    // DASHBOARD STATS (Overview: totals + recent transactions)
    // ========================================================

    let latestDashboardData = null;


    function renderIncomeExpenseChart(monthlyTrend, stats) {

        const container = document.getElementById("incomeExpenseChart");

        if (!container) return;

        // No transactions at all yet -> keep the original empty state

        if (stats.total_transactions === 0) {

            container.innerHTML = `
                <div class="chart-message">
                    <span>↗</span>
                    <p>Your financial chart will appear here
                    when transactions are added.</p>
                </div>
            `;

            return;
        }

        // If there's no month-by-month data (e.g. everything happened
        // outside the last 6 months), fall back to one bar pair showing
        // the all-time totals so the chart still reflects real data.

        const bars = (monthlyTrend && monthlyTrend.length > 0)
            ? monthlyTrend
            : [{ month: "All time", income: stats.total_income, expenses: stats.total_expenses }];

        const maxValue = Math.max(
            1,
            ...bars.map(b => Math.max(Number(b.income), Number(b.expenses)))
        );

        const chartHeight = 180;

        const barsHtml = bars.map(b => {

            const income = Number(b.income);
            const expenses = Number(b.expenses);

            const incomeHeight = Math.round((income / maxValue) * chartHeight);
            const expenseHeight = Math.round((expenses / maxValue) * chartHeight);

            const label = b.month === "All time"
                ? "All time"
                : new Date(b.month + "-01T00:00:00").toLocaleDateString(undefined, { month: "short" });

            return `
                <div style="display:flex;flex-direction:column;align-items:center;gap:6px;flex:1;">
                    <div style="display:flex;align-items:flex-end;gap:4px;height:${chartHeight}px;">
                        <div title="Income: ${formatMoney(income)}"
                             style="width:14px;height:${Math.max(incomeHeight, income > 0 ? 3 : 0)}px;background:var(--green);border-radius:3px 3px 0 0;"></div>
                        <div title="Expenses: ${formatMoney(expenses)}"
                             style="width:14px;height:${Math.max(expenseHeight, expenses > 0 ? 3 : 0)}px;background:var(--red);border-radius:3px 3px 0 0;"></div>
                    </div>
                    <small style="font-size:9px;color:#8a96a4;">${label}</small>
                </div>
            `;

        }).join("");

        container.innerHTML = `
            <div style="display:flex;align-items:flex-end;gap:10px;height:${chartHeight + 25}px;padding:10px 6px 0;">
                ${barsHtml}
            </div>
        `;
    }


    function renderCategoryBreakdown(expenseByCategory) {

        const container = document.getElementById("categoryBreakdown");

        if (!container) return;

        if (!expenseByCategory || expenseByCategory.length === 0) {

            container.innerHTML = `
                <div class="category-empty-icon">◈</div>
                <p>No expense data yet.</p>
                <small>Add expenses to see category analysis.</small>
            `;

            return;
        }

        const palette = ["green", "blue", "orange", "purple", "red"];

        const total = expenseByCategory.reduce((sum, c) => sum + Number(c.total), 0) || 1;

        const rowsHtml = expenseByCategory.map((c, index) => {

            const amount = Number(c.total);
            const percent = Math.round((amount / total) * 100);
            const color = palette[index % palette.length];

            return `
                <li style="list-style:none;margin-bottom:10px;">
                    <div style="display:flex;justify-content:space-between;font-size:10px;color:#425466;margin-bottom:4px;">
                        <span>${escapeHtml(c.category_name || "Uncategorized")}</span>
                        <span>${formatMoney(amount)} · ${percent}%</span>
                    </div>
                    <div style="height:6px;background:#eef2f5;border-radius:10px;overflow:hidden;">
                        <div style="height:100%;width:${percent}%;background:var(--${color});border-radius:10px;"></div>
                    </div>
                </li>
            `;

        }).join("");

        container.innerHTML = `<ul style="padding:4px 2px 0;margin:0;">${rowsHtml}</ul>`;
    }


    function downloadCsv(filename, rows) {

        const csvContent = rows
            .map(row => row.map(cell => {

                const value = String(cell ?? "");

                // Escape quotes/commas per basic CSV rules

                if (value.includes(",") || value.includes('"') || value.includes("\n")) {

                    return '"' + value.replace(/"/g, '""') + '"';
                }

                return value;

            }).join(","))
            .join("\n");

        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);
    }


    async function loadDashboardStats() {

        try {

            const response = await fetch(
                "api/dashboard_stats.php",
                {
                    method: "GET",
                    credentials: "include"
                }
            );

            const result = await response.json();

            if (!result.success) {

                console.error(
                    "FinTrack dashboard stats error:",
                    result.message
                );

                return;
            }

            const stats = result.stats;

            // ---- Stat cards ----

            const totalIncomeEl = document.getElementById("totalIncome");
            const totalExpensesEl = document.getElementById("totalExpenses");
            const netBalanceEl = document.getElementById("netBalance");

            if (totalIncomeEl) totalIncomeEl.textContent = formatMoney(stats.total_income);
            if (totalExpensesEl) totalExpensesEl.textContent = formatMoney(stats.total_expenses);
            if (netBalanceEl) netBalanceEl.textContent = formatMoney(stats.net_profit);

            // ---- Financial summary panel ----

            const summaryIncomeEl = document.getElementById("summaryIncome");
            const summaryExpensesEl = document.getElementById("summaryExpenses");
            const summaryBalanceEl = document.getElementById("summaryBalance");

            if (summaryIncomeEl) summaryIncomeEl.textContent = formatMoney(stats.total_income);
            if (summaryExpensesEl) summaryExpensesEl.textContent = formatMoney(stats.total_expenses);
            if (summaryBalanceEl) summaryBalanceEl.textContent = formatMoney(stats.net_profit);

            // ---- Reports section ----

            const reportIncomeEl = document.getElementById("reportIncome");
            const reportExpensesEl = document.getElementById("reportExpenses");
            const reportBalanceEl = document.getElementById("reportBalance");

            if (reportIncomeEl) reportIncomeEl.textContent = formatMoney(stats.total_income);
            if (reportExpensesEl) reportExpensesEl.textContent = formatMoney(stats.total_expenses);
            if (reportBalanceEl) reportBalanceEl.textContent = formatMoney(stats.net_profit);

            // ---- Analytics section ----

            const analyticsTransactions = document.getElementById("analyticsTransactions");
            const analyticsAverage = document.getElementById("analyticsAverage");
            const analyticsSavings = document.getElementById("analyticsSavings");

            if (analyticsTransactions) {
                analyticsTransactions.textContent = stats.total_transactions;
            }

            if (analyticsAverage) {
                const avg = stats.total_transactions > 0
                    ? (stats.total_income + stats.total_expenses) / stats.total_transactions
                    : 0;
                analyticsAverage.textContent = formatMoney(avg);
            }

            if (analyticsSavings) {
                const rate = stats.total_income > 0
                    ? (stats.net_profit / stats.total_income) * 100
                    : 0;
                analyticsSavings.textContent = rate.toFixed(1) + "%";
            }

            // ---- Charts (Income vs Expenses trend + expense by category) ----

            renderIncomeExpenseChart(result.monthly_trend || [], stats);
            renderCategoryBreakdown(result.expense_by_category || []);

            // Keep the latest data around for the Export button

            latestDashboardData = {
                stats: stats,
                expense_by_category: result.expense_by_category || [],
                monthly_trend: result.monthly_trend || []
            };

            // ---- Recent transactions table ----

            const recentBody = document.getElementById("recentTransactions");

            if (recentBody) {

                if (!result.recent_transactions || result.recent_transactions.length === 0) {

                    recentBody.innerHTML =
                        '<tr><td colspan="5" class="empty-table">No transactions yet.</td></tr>';

                } else {

                    recentBody.innerHTML = result.recent_transactions.map(tx => `
                        <tr data-type="${tx.type}">
                            <td>${formatDate(tx.transaction_date)}</td>
                            <td>${escapeHtml(tx.description)}</td>
                            <td>${escapeHtml(tx.category_name || "—")}</td>
                            <td>${tx.type === "income" ? "Income" : "Expense"}</td>
                            <td class="${tx.type === "income" ? "positive" : "negative"}">
                                ${tx.type === "income" ? "+" : "-"}${formatMoney(tx.amount)}
                            </td>
                        </tr>
                    `).join("");
                }
            }

        } catch (error) {

            console.error("FinTrack dashboard stats error:", error);
        }
    }


    function escapeHtml(text) {

        const div = document.createElement("div");
        div.textContent = text ?? "";
        return div.innerHTML;
    }


    // ========================================================
    // FULL TRANSACTIONS TABLE
    // ========================================================

    async function loadAllTransactions() {

        const tableBody = document.getElementById("transactionsTable");

        if (!tableBody) return;

        try {

            const response = await fetch(
                "api/transactions.php",
                {
                    method: "GET",
                    credentials: "include"
                }
            );

            const result = await response.json();

            if (!result.success) {

                console.error("FinTrack transactions error:", result.message);
                return;
            }

            if (!result.transactions || result.transactions.length === 0) {

                tableBody.innerHTML =
                    '<tr><td colspan="5" class="empty-table">No transactions yet.</td></tr>';

                return;
            }

            tableBody.innerHTML = result.transactions.map(tx => `
                <tr data-type="${tx.type}">
                    <td>${formatDate(tx.transaction_date)}</td>
                    <td>${escapeHtml(tx.description)}</td>
                    <td>${escapeHtml(tx.category_name || "—")}</td>
                    <td>${tx.type === "income" ? "Income" : "Expense"}</td>
                    <td class="${tx.type === "income" ? "positive" : "negative"}">
                        ${tx.type === "income" ? "+" : "-"}${formatMoney(tx.amount)}
                    </td>
                </tr>
            `).join("");

        } catch (error) {

            console.error("FinTrack transactions error:", error);
        }
    }


    // ========================================================
    // CATEGORIES TABLE (Categories section)
    // ========================================================

    async function loadCategoriesTable() {

        const tableBody = document.getElementById("categoriesTable");

        if (!tableBody) return;

        try {

            const response = await fetch(
                "api/categories.php",
                {
                    method: "GET",
                    credentials: "include"
                }
            );

            const result = await response.json();

            if (!result.success) {

                console.error("FinTrack categories error:", result.message);
                return;
            }

            if (!result.categories || result.categories.length === 0) {

                tableBody.innerHTML =
                    '<tr><td colspan="3" class="empty-table">No categories found.</td></tr>';

                return;
            }

            tableBody.innerHTML = result.categories.map(cat => `
                <tr>
                    <td>${escapeHtml(cat.name)}</td>
                    <td>${cat.type === "income" ? "Income" : "Expense"}</td>
                    <td>${cat.status === "active" ? "Active" : "Inactive"}</td>
                </tr>
            `).join("");

            // Also refresh the Add Transaction category dropdown
            populateCategoryDropdown(result.categories);

        } catch (error) {

            console.error("FinTrack categories error:", error);
        }
    }


    let allCategories = [];

    function populateCategoryDropdown(categories) {

        allCategories = categories;

        const select = document.getElementById("transactionCategory");

        if (!select) return;

        const currentType =
            document.getElementById("transactionType")?.value || "income";

        const filtered = categories.filter(cat => cat.type === currentType);

        select.innerHTML =
            '<option value="">Select Category</option>' +
            filtered.map(cat =>
                `<option value="${cat.category_id}">${escapeHtml(cat.name)}</option>`
            ).join("");
    }


    // ========================================================
    // PAYMENT METHODS (Add Transaction dropdown)
    // ========================================================

    async function loadPaymentMethods() {

        const select = document.getElementById("transactionPaymentMethod");

        if (!select) return;

        try {

            const response = await fetch(
                "api/payment_methods.php",
                {
                    method: "GET",
                    credentials: "include"
                }
            );

            const result = await response.json();

            if (!result.success) {

                console.error("FinTrack payment methods error:", result.message);
                return;
            }

            const methods = result.payment_methods || [];

            select.innerHTML =
                '<option value="">Select Method</option>' +
                methods.map(pm =>
                    `<option value="${pm.payment_method_id}">${escapeHtml(pm.name)}</option>`
                ).join("");

        } catch (error) {

            console.error("FinTrack payment methods error:", error);
        }
    }


    async function loadCurrentUser() {

        try {

            const response = await fetch(
                "api/current_user.php",
                {
                    method: "GET",
                    credentials: "include"
                }
            );


            if (!response.ok) {

                throw new Error(
                    "Server returned status " +
                    response.status
                );

            }


            const result =
                await response.json();


            console.log(
                "FinTrack current user:",
                result
            );


            // ------------------------------------------------
            // NOT LOGGED IN
            // ------------------------------------------------

            if (!result.success) {

                window.location.href =
                    "login.html";

                return;
            }


            // ------------------------------------------------
            // LOGGED IN
            // ------------------------------------------------

            const user =
                result.user;


            updateUserInterface(user);


        } catch (error) {

            console.error(
                "Unable to load current user:",
                error
            );


            window.location.href =
                "login.html";
        }
    }


    // ========================================================
    // UPDATE USER INFORMATION
    // ========================================================

    function updateUserInterface(user) {

        const fullName =
            user.full_name || "User";

        const email =
            user.email || "";

        const phone =
            user.phone || "";


        // ------------------------------------------------
        // NAME
        // ------------------------------------------------

        document
            .querySelectorAll(
                "[data-user-name]"
            )
            .forEach(element => {

                element.textContent =
                    fullName;

            });


        // ------------------------------------------------
        // EMAIL
        // ------------------------------------------------

        document
            .querySelectorAll(
                "[data-user-email]"
            )
            .forEach(element => {

                element.textContent =
                    email;

            });


        // ------------------------------------------------
        // PROFILE NAME INPUT
        // ------------------------------------------------

        const nameInput =
            document.querySelector(
                "[data-user-name-input]"
            );

        if (nameInput) {

            nameInput.value =
                fullName;

        }


        // ------------------------------------------------
        // PROFILE EMAIL INPUT
        // ------------------------------------------------

        const emailInput =
            document.querySelector(
                "[data-user-email-input]"
            );

        if (emailInput) {

            emailInput.value =
                email;

        }


        // ------------------------------------------------
        // PROFILE PHONE INPUT
        // ------------------------------------------------

        const phoneInput =
            document.querySelector(
                "[data-user-phone-input]"
            );

        if (phoneInput) {

            phoneInput.value =
                phone;

        }


        // ------------------------------------------------
        // AVATAR
        // ------------------------------------------------

        const initials =
            getInitials(fullName);


        document
            .querySelectorAll(
                "[data-user-avatar]"
            )
            .forEach(element => {

                element.textContent =
                    initials;

            });
    }


    // ========================================================
    // CREATE USER INITIALS
    // ========================================================

    function getInitials(name) {

        const parts =
            name.trim().split(/\s+/);


        if (parts.length === 1) {

            return parts[0]
                .substring(0, 2)
                .toUpperCase();

        }


        return (
            parts[0][0] +
            parts[parts.length - 1][0]
        ).toUpperCase();
    }


    // ========================================================
    // SIDEBAR NAVIGATION
    // ========================================================

    function openSection(sectionId) {

        // ----------------------------------------------------
        // UPDATE ACTIVE NAVIGATION
        // ----------------------------------------------------

        navLinks.forEach(link => {

            link.classList.toggle(
                "active",
                link.dataset.section === sectionId
            );

        });


        // ----------------------------------------------------
        // HIDE ALL DASHBOARD SECTIONS
        // ----------------------------------------------------

        dashboardSections.forEach(section => {

            section.classList.remove(
                "active-section"
            );

        });


        // ----------------------------------------------------
        // OVERVIEW
        // ----------------------------------------------------

        if (sectionId === "overview") {

            if (overviewContent) {

                overviewContent.classList.add(
                    "overview-visible"
                );

            }

            return;
        }


        // ----------------------------------------------------
        // HIDE OVERVIEW
        // ----------------------------------------------------

        if (overviewContent) {

            overviewContent.classList.remove(
                "overview-visible"
            );

        }


        // ----------------------------------------------------
        // FIND TARGET SECTION
        // ----------------------------------------------------

        const target =
            document.getElementById(sectionId);


        if (!target) {

            console.error(
                "FinTrack: Section not found:",
                sectionId
            );

            return;
        }


        // ----------------------------------------------------
        // SHOW TARGET SECTION
        // ----------------------------------------------------

        target.classList.add(
            "active-section"
        );


        // ----------------------------------------------------
        // SECTION LOGGING
        // ----------------------------------------------------

        if (sectionId === "transactions") {

            console.log(
                "Transactions section opened"
            );

        }


        if (sectionId === "income") {

            console.log(
                "Income section opened"
            );

        }


        if (sectionId === "expenses") {

            console.log(
                "Expenses section opened"
            );

        }


        if (sectionId === "categories") {

            console.log(
                "Categories section opened"
            );

        }

    }


    // ========================================================
    // NAVIGATION EVENTS
    // ========================================================

    navLinks.forEach(link => {

        link.addEventListener(
            "click",
            event => {

                event.preventDefault();


                const sectionId =
                    link.dataset.section;


                openSection(
                    sectionId
                );

            }
        );

    });


    // ========================================================
    // VIEW ALL BUTTONS
    // ========================================================

    document
        .querySelectorAll(
            "[data-open-section]"
        )
        .forEach(button => {

            button.addEventListener(
                "click",
                () => {

                    const sectionId =
                        button.dataset.openSection;


                    openSection(
                        sectionId
                    );

                }
            );

        });


    // ========================================================
    // TRANSACTION TYPE SELECTOR
    // ========================================================

    const typeButtons =
        document.querySelectorAll(
            "[data-transaction-type]"
        );


    const transactionType =
        document.getElementById(
            "transactionType"
        );


    typeButtons.forEach(button => {

        button.addEventListener(
            "click",
            () => {

                typeButtons.forEach(
                    item => {

                        item.classList.remove(
                            "selected"
                        );

                    }
                );


                button.classList.add(
                    "selected"
                );


                const selectedType =
                    button.dataset.transactionType;


                if (transactionType) {

                    transactionType.value =
                        selectedType;

                }

                populateCategoryDropdown(allCategories);

            }
        );

    });


    // ========================================================
    // ADD INCOME / ADD EXPENSE
    // ========================================================

    document
        .querySelectorAll(
            "[data-add-type]"
        )
        .forEach(button => {

            button.addEventListener(
                "click",
                () => {

                    const type =
                        button.dataset.addType;


                    openSection(
                        "addTransaction"
                    );


                    typeButtons.forEach(
                        item => {

                            item.classList.toggle(
                                "selected",
                                item.dataset.transactionType === type
                            );

                        }
                    );


                    if (transactionType) {

                        transactionType.value =
                            type;

                    }

                    populateCategoryDropdown(allCategories);

                }
            );

        });


    // ========================================================
    // ADD TRANSACTION BUTTON
    // ========================================================

    const addTransactionButton =
        document.getElementById(
            "addTransactionButton"
        );


    if (addTransactionButton) {

        addTransactionButton.addEventListener(
            "click",
            () => {

                openSection(
                    "addTransaction"
                );

                const dateInput = document.getElementById("transactionDate");

                if (dateInput && !dateInput.value) {
                    dateInput.value = new Date().toISOString().split("T")[0];
                }

            }
        );

    }


    // ========================================================
    // CANCEL TRANSACTION
    // ========================================================

    const cancelTransaction =
        document.getElementById(
            "cancelTransaction"
        );


    if (cancelTransaction) {

        cancelTransaction.addEventListener(
            "click",
            () => {

                openSection(
                    "transactions"
                );

            }
        );

    }


    // ========================================================
    // TRANSACTION FILTER
    // ========================================================

    const filterButtons =
        document.querySelectorAll(
            ".transaction-tabs button"
        );


    filterButtons.forEach(button => {

        button.addEventListener(
            "click",
            () => {

                filterButtons.forEach(
                    item => {

                        item.classList.remove(
                            "active"
                        );

                    }
                );


                button.classList.add(
                    "active"
                );


                const filter =
                    button.dataset.filter;


                filterTransactions(
                    filter
                );

            }
        );

    });


    function filterTransactions(filter) {

        const rows =
            document.querySelectorAll(
                "#transactionsTable tr[data-type]"
            );


        rows.forEach(row => {

            const type =
                row.dataset.type;


            if (
                filter === "all" ||
                type === filter
            ) {

                row.style.display = "";

            } else {

                row.style.display = "none";

            }

        });

    }


    // ========================================================
    // SEARCH TRANSACTIONS
    // ========================================================

    const transactionSearch =
        document.getElementById(
            "transactionSearch"
        );


    if (transactionSearch) {

        transactionSearch.addEventListener(
            "input",
            () => {

                const search =
                    transactionSearch.value
                        .toLowerCase()
                        .trim();


                const rows =
                    document.querySelectorAll(
                        "#transactionsTable tr[data-type]"
                    );


                rows.forEach(row => {

                    const text =
                        row.textContent
                            .toLowerCase();


                    row.style.display =
                        text.includes(search)
                            ? ""
                            : "none";

                });

            }
        );

    }


    // ========================================================
    // ADD TRANSACTION FORM
    // ========================================================
    // This sends the form directly to:
    //
    // api/add_transaction.php
    //
    // The PHP file then uses:
    //
    // DB.php
    //
    // and inserts the transaction into:
    //
    // transactions
    // ========================================================

    const transactionForm =
        document.getElementById(
            "transactionForm"
        );


    if (transactionForm) {

        transactionForm.addEventListener(
            "submit",
            async event => {

                event.preventDefault();


                // ------------------------------------------------
                // COLLECT FORM DATA
                // ------------------------------------------------

                const formData =
                    new FormData(
                        transactionForm
                    );


                // ------------------------------------------------
                // SEND TO PHP
                // ------------------------------------------------

                try {

                    const response =
                        await fetch(
                            "api/add_transaction.php",
                            {
                                method: "POST",
                                credentials: "include",
                                body: formData
                            }
                        );


                    // ------------------------------------------------
                    // CHECK HTTP RESPONSE
                    // ------------------------------------------------

                    if (!response.ok) {

                        throw new Error(
                            "Server returned status " +
                            response.status
                        );

                    }


                    // ------------------------------------------------
                    // READ JSON
                    // ------------------------------------------------

                    const result =
                        await response.json();


                    console.log(
                        "FinTrack Add Transaction:",
                        result
                    );


                    // ------------------------------------------------
                    // SUCCESS
                    // ------------------------------------------------

                    if (result.success) {

                        alert(
                            "Transaction added successfully."
                        );


                        // Clear form

                        transactionForm.reset();


                        // Set default transaction type

                        if (transactionType) {

                            transactionType.value =
                                "income";

                        }


                        // Reset type buttons

                        typeButtons.forEach(
                            button => {

                                button.classList.toggle(
                                    "selected",
                                    button.dataset.transactionType === "income"
                                );

                            }
                        );


                        // Refresh data everywhere it's shown

                        loadDashboardStats();
                        loadAllTransactions();

                        // Return to transactions

                        openSection(
                            "transactions"
                        );


                    } else {

                        // ------------------------------------------------
                        // PHP VALIDATION ERROR
                        // ------------------------------------------------

                        alert(
                            result.message ||
                            "Failed to add transaction."
                        );

                    }


                } catch (error) {

                    console.error(
                        "FinTrack transaction error:",
                        error
                    );


                    alert(
                        "Unable to connect to the server. Please check your PHP/API connection."
                    );

                }

            }
        );

    }


    // ========================================================
    // ADD CATEGORY MODAL
    // ========================================================

    const addCategoryModal = document.getElementById("addCategoryModal");
    const openAddCategoryBtn = document.getElementById("openAddCategory");
    const cancelAddCategoryBtn = document.getElementById("cancelAddCategory");
    const addCategoryForm = document.getElementById("addCategoryForm");

    function showAddCategoryModal() {
        if (addCategoryModal) {
            addCategoryModal.style.display = "flex";
        }
    }

    function hideAddCategoryModal() {
        if (addCategoryModal) {
            addCategoryModal.style.display = "none";
        }
        if (addCategoryForm) {
            addCategoryForm.reset();
        }
    }

    if (openAddCategoryBtn) {
        openAddCategoryBtn.addEventListener("click", showAddCategoryModal);
    }

    if (cancelAddCategoryBtn) {
        cancelAddCategoryBtn.addEventListener("click", hideAddCategoryModal);
    }

    // Click outside the panel closes the modal too
    if (addCategoryModal) {
        addCategoryModal.addEventListener("click", (event) => {
            if (event.target === addCategoryModal) {
                hideAddCategoryModal();
            }
        });
    }

    if (addCategoryForm) {

        addCategoryForm.addEventListener("submit", async (event) => {

            event.preventDefault();

            const name = document.getElementById("newCategoryName").value.trim();
            const type = document.getElementById("newCategoryType").value;

            if (!name) {
                alert("Please enter a category name.");
                return;
            }

            try {

                const response = await fetch("api/categories.php", {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ name, type })
                });

                const result = await response.json();

                if (result.success) {

                    hideAddCategoryModal();
                    loadCategoriesTable();

                } else {

                    alert(result.message || "Failed to add category.");
                }

            } catch (error) {

                console.error("FinTrack add category error:", error);
                alert("Unable to connect to the server.");
            }

        });
    }


    // ========================================================
    // BUDGETS
    // ========================================================

    async function loadBudgets() {

        const tableBody = document.getElementById("budgetsTable");

        if (!tableBody) return;

        try {

            const response = await fetch("api/budgets.php", {
                method: "GET",
                credentials: "include"
            });

            const result = await response.json();

            if (!result.success) {

                console.error("FinTrack budgets error:", result.message);
                return;
            }

            if (!result.budgets || result.budgets.length === 0) {

                tableBody.innerHTML =
                    '<tr><td colspan="5" class="empty-table">No budgets set yet.</td></tr>';

                return;
            }

            tableBody.innerHTML = result.budgets.map(b => {

                const remaining = Number(b.amount) - Number(b.spent);

                return `
                    <tr>
                        <td>${escapeHtml(b.category_name || "—")}</td>
                        <td>${formatDate(b.start_date)} \u2013 ${formatDate(b.end_date)}</td>
                        <td>${formatMoney(b.amount)}</td>
                        <td>${formatMoney(b.spent)}</td>
                        <td class="${remaining < 0 ? "negative" : "positive"}">
                            ${formatMoney(remaining)}
                        </td>
                    </tr>
                `;
            }).join("");

        } catch (error) {

            console.error("FinTrack budgets error:", error);
        }
    }


    function populateBudgetCategoryDropdown(categories) {

        const select = document.getElementById("newBudgetCategory");

        if (!select) return;

        const expenseCategories = categories.filter(cat => cat.type === "expense");

        select.innerHTML =
            '<option value="">Select Category</option>' +
            expenseCategories.map(cat =>
                `<option value="${cat.category_id}">${escapeHtml(cat.name)}</option>`
            ).join("");
    }


    // ========================================================
    // ADD BUDGET MODAL
    // ========================================================

    const addBudgetModal = document.getElementById("addBudgetModal");
    const openAddBudgetBtn = document.getElementById("openAddBudget");
    const cancelAddBudgetBtn = document.getElementById("cancelAddBudget");
    const addBudgetForm = document.getElementById("addBudgetForm");

    function showAddBudgetModal() {

        // Refresh the category options every time it opens,
        // in case a category was added since page load
        populateBudgetCategoryDropdown(allCategories);

        if (addBudgetModal) {
            addBudgetModal.style.display = "flex";
        }
    }

    function hideAddBudgetModal() {
        if (addBudgetModal) {
            addBudgetModal.style.display = "none";
        }
        if (addBudgetForm) {
            addBudgetForm.reset();
        }
    }

    if (openAddBudgetBtn) {
        openAddBudgetBtn.addEventListener("click", showAddBudgetModal);
    }

    if (cancelAddBudgetBtn) {
        cancelAddBudgetBtn.addEventListener("click", hideAddBudgetModal);
    }

    if (addBudgetModal) {
        addBudgetModal.addEventListener("click", (event) => {
            if (event.target === addBudgetModal) {
                hideAddBudgetModal();
            }
        });
    }

    if (addBudgetForm) {

        addBudgetForm.addEventListener("submit", async (event) => {

            event.preventDefault();

            const category_id = document.getElementById("newBudgetCategory").value;
            const amount = document.getElementById("newBudgetAmount").value;
            const start_date = document.getElementById("newBudgetStartDate").value;
            const end_date = document.getElementById("newBudgetEndDate").value;

            if (!category_id || !amount || !start_date || !end_date) {
                alert("Please fill in all fields.");
                return;
            }

            try {

                const response = await fetch("api/budgets.php", {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        category_id,
                        amount,
                        start_date,
                        end_date
                    })
                });

                const result = await response.json();

                if (result.success) {

                    hideAddBudgetModal();
                    loadBudgets();

                } else {

                    alert(result.message || "Failed to add budget.");
                }

            } catch (error) {

                console.error("FinTrack add budget error:", error);
                alert("Unable to connect to the server.");
            }

        });
    }


    // ========================================================
    // SAVE PROFILE
    // ========================================================

    const saveProfile =
        document.getElementById(
            "saveProfile"
        );


    if (saveProfile) {

        saveProfile.addEventListener(
            "click",
            async event => {

                event.preventDefault();


                const fullName =
                    document
                        .getElementById("profileFullName")
                        .value.trim();

                const email =
                    document
                        .getElementById("profileEmail")
                        .value.trim();

                const phone =
                    document
                        .getElementById("profilePhone")
                        .value.trim();


                if (fullName === "" || email === "") {

                    alert("Full name and email are required.");
                    return;
                }


                saveProfile.disabled = true;

                const originalLabel = saveProfile.textContent;

                saveProfile.textContent = "Saving...";


                try {

                    const response =
                        await fetch(
                            "api/update_profile.php",
                            {
                                method: "POST",
                                credentials: "include",
                                headers: {
                                    "Content-Type": "application/json"
                                },
                                body: JSON.stringify({
                                    full_name: fullName,
                                    email: email,
                                    phone: phone
                                })
                            }
                        );

                    const result =
                        await response.json();


                    if (!result.success) {

                        alert(result.message || "Unable to save profile.");
                        return;
                    }


                    // Refresh name/avatar shown across the dashboard

                    updateUserInterface(result.user);

                    alert("Profile updated successfully.");


                } catch (error) {

                    console.error(
                        "Update profile error:",
                        error
                    );

                    alert("Unable to connect to the server. Please try again.");

                } finally {

                    saveProfile.disabled = false;
                    saveProfile.textContent = originalLabel;
                }

            }
        );

    }


    // ========================================================
    // SETTINGS (saved locally per-browser)
    // ========================================================

    const SETTINGS_KEY = "fintrackSettings";

    const settingsFields = {
        currency: document.getElementById("currencySetting"),
        dateFormat: document.querySelector('#settings .settings-grid label:nth-child(2) select'),
        timeZone: document.querySelector('#settings .settings-grid label:nth-child(3) select'),
        language: document.querySelector('#settings .settings-grid label:nth-child(4) select'),
        theme: document.querySelector('#settings .settings-grid label:nth-child(5) select')
    };


    function loadSettings() {

        const saved = localStorage.getItem(SETTINGS_KEY);

        if (!saved) return;

        try {

            const parsed = JSON.parse(saved);

            Object.keys(settingsFields).forEach(key => {

                const field = settingsFields[key];

                if (field && parsed[key] !== undefined) {

                    field.value = parsed[key];
                }
            });

        } catch (error) {

            console.error("Unable to load saved settings:", error);
        }
    }


    loadSettings();


    const saveSettings =
        document.getElementById(
            "saveSettings"
        );


    if (saveSettings) {

        saveSettings.addEventListener(
            "click",
            event => {

                event.preventDefault();

                const values = {};

                Object.keys(settingsFields).forEach(key => {

                    const field = settingsFields[key];

                    if (field) {

                        values[key] = field.value;
                    }
                });

                localStorage.setItem(
                    SETTINGS_KEY,
                    JSON.stringify(values)
                );

                alert("Settings saved.");
            }
        );

    }


    // ========================================================
    // EXPORT REPORT (CSV of all transactions)
    // ========================================================

    const exportReport =
        document.getElementById(
            "exportReport"
        );


    if (exportReport) {

        exportReport.addEventListener(
            "click",
            async event => {

                event.preventDefault();

                const originalLabel = exportReport.textContent;

                exportReport.disabled = true;
                exportReport.textContent = "Exporting...";

                try {

                    const response = await fetch(
                        "api/transactions.php",
                        {
                            method: "GET",
                            credentials: "include"
                        }
                    );

                    const result = await response.json();

                    if (!result.success) {

                        alert(result.message || "Unable to export transactions.");
                        return;
                    }

                    const transactions = result.transactions || [];

                    const rows = [
                        ["Date", "Description", "Category", "Type", "Amount", "Payment Method", "Reference"]
                    ];

                    transactions.forEach(tx => {

                        rows.push([
                            tx.transaction_date,
                            tx.description,
                            tx.category_name || "",
                            tx.type,
                            tx.amount,
                            tx.payment_method_name || "",
                            tx.reference || ""
                        ]);
                    });

                    if (latestDashboardData) {

                        rows.push([]);
                        rows.push(["Total Income", "", "", "", latestDashboardData.stats.total_income]);
                        rows.push(["Total Expenses", "", "", "", latestDashboardData.stats.total_expenses]);
                        rows.push(["Net Balance", "", "", "", latestDashboardData.stats.net_profit]);
                    }

                    const today = new Date().toISOString().slice(0, 10);

                    downloadCsv(`fintrack-report-${today}.csv`, rows);

                } catch (error) {

                    console.error("Export error:", error);
                    alert("Unable to connect to the server. Please try again.");

                } finally {

                    exportReport.disabled = false;
                    exportReport.textContent = originalLabel;
                }

            }
        );

    }


    // ========================================================
    // LOGOUT
    // ========================================================

    async function performLogout() {

        try {

            const response =
                await fetch(
                    "api/logout.php",
                    {
                        method: "POST",
                        credentials: "include"
                    }
                );


            console.log(
                "Logout response:",
                response.status
            );


        } catch (error) {

            console.error(
                "Logout error:",
                error
            );

        }


        // ------------------------------------------------
        // RETURN TO LOGIN
        // ------------------------------------------------

        window.location.href =
            "login.html";
    }


    const logout =
        document.getElementById(
            "logout"
        );


    if (logout) {

        logout.addEventListener(
            "click",
            event => {

                event.preventDefault();

                performLogout();
            }
        );

    }


    // Second, always-visible logout button in the header

    const logoutHeader =
        document.getElementById(
            "logoutHeader"
        );


    if (logoutHeader) {

        logoutHeader.addEventListener(
            "click",
            event => {

                event.preventDefault();

                performLogout();
            }
        );

    }


    // ========================================================
    // DEFAULT PAGE
    // ========================================================

    openSection(
        "overview"
    );

});