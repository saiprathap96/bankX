
const token = sessionStorage.getItem("token");

const message = document.getElementById("message");

const tableHead = document.getElementById("tableHead");

const tableBody = document.getElementById("tableBody");

let requestId = 0;

// LOGOUT

function logout() {

    sessionStorage.removeItem("token");

    window.location.replace("/index.html");

}

document.getElementById("logoutButton")
    .addEventListener("click", logout);

// FORMAT MONEY

function money(amount) {

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR"
    }).format(amount / 100);

}

// DISPLAY MESSAGE

function showMessage(text, error = false) {

    message.textContent = text;

    message.style.color =
        error ? "#f87171" : "#4ade80";

}

// API REQUEST

async function apiRequest(
    url,
    method = "GET",
    body = null
) {

    const options = {

        method,

        headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
        },

        cache: "no-store"

    };

    if (body !== null) {

        options.body = JSON.stringify(body);

    }

    const response = await fetch(url, options);

    if (response.status === 401) {

        logout();

        throw new Error("Session expired");

    }

    const data = await response.json();

    if (!response.ok) {

        throw new Error(
            data.message || "Request failed"
        );

    }

    return data;

}

// LOAD DASHBOARD

async function loadDashboard() {

    try {

        const data = await apiRequest("/admin/dashboard");

        document.getElementById("totalUsers")
            .textContent = data.totalUsers;

        document.getElementById("totalCustomers")
            .textContent = data.totalCustomers;

        document.getElementById("totalAccounts")
            .textContent = data.totalAccounts;

        document.getElementById("activeAccounts")
            .textContent = data.activeAccounts;

        document.getElementById("totalTransactions")
            .textContent = data.totalTransactions;

        document.getElementById("totalBalance")
            .textContent = money(data.totalBalance);

        showMessage("Dashboard loaded successfully");

    } catch (error) {

        showMessage(error.message, true);

    }

}

// CREATE TABLE

function renderTable(title, headers, rows) {

    document.getElementById("tableTitle")
        .textContent = title;

    tableHead.replaceChildren();

    tableBody.replaceChildren();

    const headerRow = document.createElement("tr");

    headers.forEach(header => {

        const th = document.createElement("th");

        th.textContent = header;

        headerRow.appendChild(th);

    });

    tableHead.appendChild(headerRow);

    rows.forEach(values => {

        const row = document.createElement("tr");

        values.forEach(value => {

            const td = document.createElement("td");

            if (value instanceof HTMLElement) {

                td.appendChild(value);

            } else {

                td.textContent = value ?? "-";

            }

            row.appendChild(td);

        });

        tableBody.appendChild(row);

    });

    if (rows.length === 0) {

        const row = document.createElement("tr");

        const td = document.createElement("td");

        td.colSpan = headers.length;

        td.textContent = "No records found";

        row.appendChild(td);

        tableBody.appendChild(row);

    }

}

// VIEW USERS

async function loadUsers() {

    const id = ++requestId;

    try {

        const users = await apiRequest("/admin/users");

        if (id !== requestId) return;

        renderTable(
            "Registered Users",
            ["Name", "Email", "Role", "Created"],
            users.map(user => [
                user.name,
                user.email,
                user.role,
                user.created_at
                    ? new Date(user.created_at)
                        .toLocaleDateString()
                    : "-"
            ])
        );

        showMessage(users.length + " users displayed");

    } catch (error) {

        if (id === requestId) {
            showMessage(error.message, true);
        }

    }

}

// VIEW CUSTOMERS

async function loadCustomers() {

    const id = ++requestId;

    try {

        const customers = await apiRequest(
            "/admin/customers"
        );

        if (id !== requestId) return;

        renderTable(
            "Customer Records",
            ["Name", "Email", "Phone"],
            customers.map(customer => [
                customer.name,
                customer.email,
                customer.phone
            ])
        );

        showMessage(
            customers.length + " customers displayed"
        );

    } catch (error) {

        if (id === requestId) {
            showMessage(error.message, true);
        }

    }

}

// ACCOUNT STATUS BUTTON

function statusButton(account) {

    const button = document.createElement("button");

    const newStatus = account.status === "Active"
        ? "Inactive"
        : "Active";

    button.textContent = newStatus === "Active"
        ? "Activate"
        : "Deactivate";

    button.style.background = newStatus === "Active"
        ? "#16a34a"
        : "#dc2626";

    button.addEventListener("click", async () => {

        const confirmed = window.confirm(
            `Change ${account.account_number} to ${newStatus}?`
        );

        if (!confirmed) return;

        button.disabled = true;

        try {

            const result = await apiRequest(

                "/admin/accounts/" +
                encodeURIComponent(account.account_number) +
                "/status",

                "PUT",

                { status: newStatus }

            );

            showMessage(result.message);

            await loadDashboard();

            await loadAccounts();

        } catch (error) {

            showMessage(error.message, true);

        } finally {

            button.disabled = false;

        }

    });

    return button;

}

// VIEW ACCOUNTS

async function loadAccounts() {

    const id = ++requestId;

    try {

        const accounts = await apiRequest(
            "/admin/accounts"
        );

        if (id !== requestId) return;

        renderTable(

            "Bank Accounts",

            [
                "Account Number",
                "Customer",
                "Type",
                "Balance",
                "Status",
                "Action"
            ],

            accounts.map(account => [

                account.account_number,

                account.customer_id?.name || "-",

                account.account_type,

                money(account.balance),

                account.status,

                statusButton(account)

            ])

        );

        showMessage(
            accounts.length + " accounts displayed"
        );

    } catch (error) {

        if (id === requestId) {
            showMessage(error.message, true);
        }

    }

}

// VIEW TRANSACTIONS

async function loadTransactions() {

    const id = ++requestId;

    try {

        const transactions = await apiRequest(
            "/admin/transactions"
        );

        if (id !== requestId) return;

        renderTable(

            "Transaction History",

            [
                "Account",
                "Type",
                "Amount",
                "Balance",
                "Reference",
                "Date"
            ],

            transactions.map(transaction => [

                transaction.account_id?.account_number || "-",

                transaction.transaction_type,

                money(transaction.amount),

                money(transaction.balance_after),

                transaction.reference_number,

                transaction.created_at
                    ? new Date(transaction.created_at)
                        .toLocaleString()
                    : "-"

            ])

        );

        showMessage(
            transactions.length +
            " transactions displayed"
        );

    } catch (error) {

        if (id === requestId) {
            showMessage(error.message, true);
        }

    }

}

// BUTTON EVENTS

document.getElementById("refreshButton")
    .addEventListener("click", loadDashboard);

document.getElementById("usersButton")
    .addEventListener("click", loadUsers);

document.getElementById("customersButton")
    .addEventListener("click", loadCustomers);

document.getElementById("accountsButton")
    .addEventListener("click", loadAccounts);

document.getElementById("transactionsButton")
    .addEventListener("click", loadTransactions);

// INITIALIZE ADMIN DASHBOARD

async function initialize() {

    if (!token) {

        logout();

        return;

    }

    try {

        const profile = await apiRequest("/auth/profile");

        const user = profile.user || profile;

        if (user.role !== "admin") {

            window.location.replace("/dashboard.html");

            return;

        }

        await apiRequest("/admin/dashboard");

        document.getElementById("adminName")
            .textContent = "Welcome, " + user.name;

        document.getElementById("adminContent")
            .hidden = false;

        await loadDashboard();

        await loadAccounts();

    } catch (error) {

        showMessage(error.message, true);

    }

}

initialize();
