
"use strict";

// ========================================
// BANKX COMPLETE CUSTOMER DASHBOARD
// ========================================

const $ = id => document.getElementById(id);

const token = sessionStorage.getItem("token");

let account = null;
let mode = "deposit";
let busy = false;
let generation = 0;

const panels = [
    "transactionPanel",
    "historyPanel",
    "passbookPanel",
    "statementPanel"
];

const labels = {
    deposit: "Deposit",
    withdraw: "Withdrawal",
    transfer: "Transfer"
};


// ========================================
// FORMAT CURRENCY
// ========================================

function money(n) {

    if (n == null || !Number.isFinite(Number(n))) {
        return "—";
    }

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR"
    }).format(Number(n) / 100);

}


// ========================================
// STATUS MESSAGE
// ========================================

function message(id, text, error = false) {

    $(id).textContent = text;

    $(id).className = error ? "error" : "success";

}


// ========================================
// LOGOUT
// ========================================

function logout() {

    sessionStorage.removeItem("token");

    location.replace("/index.html");

}


// ========================================
// API REQUEST
// ========================================

async function request(url, body) {

    const response = await fetch(url, {

        method: body === undefined ? "GET" : "POST",

        headers: {
            Authorization: `Bearer ${token}`,

            ...(body === undefined
                ? {}
                : { "Content-Type": "application/json" })
        },

        body: body === undefined
            ? undefined
            : JSON.stringify(body),

        cache: "no-store"

    });

    if (response.status === 401) {

        logout();

        throw new Error("Session expired");

    }

    return response;

}


async function api(url, body) {

    const response = await request(url, body);

    let data;

    try {

        data = await response.json();

    } catch {

        throw new Error(
            `Invalid server response (${response.status})`
        );

    }

    if (!response.ok) {

        throw new Error(
            data.message ||
            data.error ||
            `Request failed (${response.status})`
        );

    }

    return data;

}


// ========================================
// LOCK BUTTONS DURING PROCESSING
// ========================================

function lock(value) {

    busy = value;

    document.querySelectorAll(
        "#actions button, " +
        "#transactionForm button, " +
        "#statementForm button"
    ).forEach(button => {

        button.disabled = value;

    });

}


// ========================================
// SHOW SELECTED PANEL
// ========================================

function show(id) {

    generation++;

    panels.forEach(panel => {

        $(panel).hidden = panel !== id;

    });

    if (id) {

        $(id).scrollIntoView({

            behavior: "smooth",
            block: "nearest"

        });

    }

}


// ========================================
// CHECK ACCOUNT AVAILABILITY
// ========================================

function available() {

    if (busy) return false;

    if (!account) {

        message("status", "No account available", true);

        return false;

    }

    return true;

}


// ========================================
// LOAD CUSTOMER DASHBOARD
// ========================================

async function loadDashboard() {

    try {

        // GET CUSTOMER PROFILE

        const profile = await api("/auth/profile");

        const user = profile.user || profile;

        $("customerName").textContent =
            "Welcome, " + (user.name || "Customer");


        // GET CUSTOMER ACCOUNTS

        const data = await api("/accounts/my-accounts");

        const list = Array.isArray(data)
            ? data
            : data.accounts;

        if (!Array.isArray(list) || !list.length) {

            throw new Error("No bank accounts found");

        }

        account = list[0];


        // DISPLAY ACCOUNT DETAILS

        $("balance").textContent =
            money(account.balance);

        $("accountNumber").textContent =
            account.account_number;

        $("accountDetails").textContent =
            account.account_number;

        $("accountType").textContent =
            account.account_type;

        $("accountStatus").textContent =
            account.status;

        message(
            "status",
            "Account details loaded successfully"
        );

        return true;

    } catch (error) {

        account = null;

        $("balance").textContent = "Unavailable";

        message("status", error.message, true);

        return false;

    }

}


// ========================================
// OPEN DEPOSIT, WITHDRAWAL OR TRANSFER
// ========================================

function openTransaction(type) {

    if (!available()) return;

    if (account.status !== "Active") {

        message("status", "Account is not active", true);

        return;

    }

    mode = type;

    $("transactionForm").reset();

    $("transactionAccount").value =
        account.account_number;

    $("transactionTitle").textContent =
        type === "withdraw"
            ? "Withdraw Money"
            : labels[type] + " Money";

    $("confirmButton").textContent =
        "Confirm " + labels[type];

    $("receiverField").hidden =
        type !== "transfer";

    $("receiverAccount").required =
        type === "transfer";

    message("transactionMessage", "");

    show("transactionPanel");

}


// ========================================
// PROCESS TRANSACTIONS
// ========================================

$("transactionForm").addEventListener(
    "submit", async event => {

        event.preventDefault();

        if (!available()) return;

        const value = $("transactionAmount")
            .value.trim();


        // VALIDATE AMOUNT

        if (!/^\d+(\.\d{1,2})?$/.test(value)) {

            message(
                "transactionMessage",
                "Enter a valid rupee amount",
                true
            );

            return;

        }


        // CONVERT RUPEES TO PAISE

        const [whole, fraction = ""] =
            value.split(".");

        const amount =
            Number(whole) * 100 +
            Number(fraction.padEnd(2, "0"));

        if (
            !Number.isSafeInteger(amount) ||
            amount <= 0
        ) {

            message(
                "transactionMessage",
                "Invalid amount",
                true
            );

            return;

        }


        // CHECK AVAILABLE BALANCE

        if (
            mode !== "deposit" &&
            amount > account.balance
        ) {

            message(
                "transactionMessage",
                "Insufficient balance",
                true
            );

            return;

        }


        // DEPOSIT AND WITHDRAWAL BODY

        let body = {

            account_number: account.account_number,

            amount: amount

        };


        // TRANSFER BODY

        if (mode === "transfer") {

            const receiver = $("receiverAccount")
                .value.trim().toUpperCase();

            if (
                !receiver ||
                receiver ===
                account.account_number.toUpperCase()
            ) {

                message(
                    "transactionMessage",
                    "Enter a different receiver account",
                    true
                );

                return;

            }

            body = {

                from_account: account.account_number,

                to_account: receiver,

                amount: amount

            };

        }


        // CONFIRM TRANSACTION

        const approved = confirm(

            `Confirm ${mode} of ${money(amount)}` +

            (body.to_account
                ? " to " + body.to_account
                : "") +

            "?"

        );

        if (!approved) return;


        // DISABLE BUTTONS

        lock(true);

        $("confirmButton").textContent =
            "Processing...";


        try {

            const data = await api(

                `/accounts/${mode}`,

                body

            );

            message(

                "transactionMessage",

                data.message || "Transaction successful"

            );

            $("transactionAmount").value = "";

            $("receiverAccount").value = "";


            // REFRESH ACCOUNT BALANCE

            if (!await loadDashboard()) {

                message(

                    "transactionMessage",

                    "Transaction accepted; balance refresh failed. Reload before retrying.",

                    true

                );

            }

        } catch (error) {

            message(

                "transactionMessage",

                error.message +
                ". Check balance before retrying.",

                true

            );

        } finally {

            lock(false);

            $("confirmButton").textContent =
                "Confirm " + labels[mode];

        }

    }
);


// ========================================
// EXTRACT TRANSACTION RECORDS
// ========================================

function records(data) {

    if (Array.isArray(data)) return data;

    const keys = [

        "transactions",
        "entries",
        "records",
        "passbook",
        "statement",
        "data"

    ];

    for (const key of keys) {

        if (Array.isArray(data?.[key])) {

            return data[key];

        }

        if (
            data?.[key] &&
            typeof data[key] === "object"
        ) {

            for (const sub of [
                "transactions",
                "entries",
                "records"
            ]) {

                if (Array.isArray(data[key][sub])) {

                    return data[key][sub];

                }

            }

        }

    }

    throw new Error(
        "Unexpected API response: check backend JSON structure"
    );

}


// ========================================
// IDENTIFY CREDIT OR DEBIT
// ========================================

function direction(transaction) {

    const type = String(

        transaction.transaction_type ||
        transaction.type ||
        ""

    ).toLowerCase();

    if ([
        "deposit",
        "transfer in",
        "credit"
    ].includes(type)) {

        return "credit";

    }

    if ([
        "withdrawal",
        "withdraw",
        "transfer out",
        "debit"
    ].includes(type)) {

        return "debit";

    }

    return "";

}


// ========================================
// DISPLAY TABLE RECORDS
// ========================================

function renderRows(id, list, passbook = false) {

    const body = $(id);

    body.replaceChildren();

    for (const transaction of list) {

        const row = document.createElement("tr");

        const dir = direction(transaction);

        const amount = transaction.amount;

        let values;


        // PASSBOOK TABLE

        if (passbook) {

            values = [

                transaction.created_at ||
                transaction.date ||
                "—",

                transaction.description ||
                transaction.transaction_type ||
                transaction.type ||
                "—",

                dir === "debit"
                    ? money(amount)
                    : transaction.debit != null
                        ? money(transaction.debit)
                        : "—",

                dir === "credit"
                    ? money(amount)
                    : transaction.credit != null
                        ? money(transaction.credit)
                        : "—",

                money(
                    transaction.balance_after ??
                    transaction.balance
                )

            ];

        } else {

            // HISTORY AND STATEMENT TABLE

            values = [

                transaction.created_at ||
                transaction.date ||
                "—",

                transaction.transaction_type ||
                transaction.type ||
                "—",

                money(amount),

                money(
                    transaction.balance_after ??
                    transaction.balance
                ),

                transaction.reference_number || "—"

            ];

        }


        // CREATE TABLE CELLS

        values.forEach((value, index) => {

            const cell = document.createElement("td");

            cell.textContent = value;

            if (!passbook && index === 2) {

                cell.className = dir;

            }

            if (passbook && index === 2) {

                cell.className = "debit";

            }

            if (passbook && index === 3) {

                cell.className = "credit";

            }

            row.append(cell);

        });

        body.append(row);

    }

}


// ========================================
// TRANSACTION HISTORY MODULE
// ========================================

async function loadHistory() {

    if (!available()) return;

    const g = ++generation;

    $("historyBody").replaceChildren();

    message("historyMessage", "Loading...");

    try {

        const type = $("historyFilter").value;

        const url = "/transactions/filter" +

            (type
                ? "?type=" + encodeURIComponent(type)
                : "");

        const data = await api(url);

        if (g !== generation) return;

        const list = records(data).filter(

            transaction =>
                transaction.account_number ===
                account.account_number

        );

        renderRows("historyBody", list);

        message(

            "historyMessage",

            `${list.length} transactions found`

        );

    } catch (error) {

        if (g === generation) {

            message(
                "historyMessage",
                error.message,
                true
            );

        }

    }

}


// ========================================
// DIGITAL PASSBOOK MODULE
// ========================================

async function loadPassbook() {

    if (!available()) return;

    const g = ++generation;

    $("passbookBody").replaceChildren();

    message("passbookMessage", "Loading...");

    try {

        const data = await api(

            "/passbook/" +

            encodeURIComponent(account.account_number)

        );

        if (g !== generation) return;

        const list = records(data);

        renderRows("passbookBody", list, true);

        message(

            "passbookMessage",

            `${list.length} entries found`

        );

    } catch (error) {

        if (g === generation) {

            message(
                "passbookMessage",
                error.message,
                true
            );

        }

    }

}


// ========================================
// BANK STATEMENT URL
// ========================================

function statementPath(pdf = false) {

    const start = $("startDate").value;

    const end = $("endDate").value;

    if (!start || !end || start > end) {

        throw new Error("Select a valid date range");

    }

    const query = new URLSearchParams({

        start_date: start,

        end_date: end

    });

    return "/statements/" +

        (pdf ? "pdf/" : "") +

        encodeURIComponent(account.account_number) +

        "?" + query;

}


// ========================================
// VIEW BANK STATEMENT
// ========================================

$("statementForm").addEventListener(
    "submit", async event => {

        event.preventDefault();

        if (!available()) return;

        const g = ++generation;

        $("statementBody").replaceChildren();

        $("statementSummary").textContent = "";

        message("statementMessage", "Loading...");

        try {

            const data = await api(statementPath());

            if (g !== generation) return;

            const list = records(data);

            renderRows("statementBody", list);

            const summary =

                data.summary ||
                data.statement ||
                data;

            const opening =

                summary.opening_balance ??
                summary.openingBalance;

            const closing =

                summary.closing_balance ??
                summary.closingBalance;

            if (opening != null || closing != null) {

                $("statementSummary").textContent =

                    `Opening balance: ${money(opening)}` +

                    ` | Closing balance: ${money(closing)}`;

            }

            message(

                "statementMessage",

                `${list.length} transactions found`

            );

        } catch (error) {

            if (g === generation) {

                message(
                    "statementMessage",
                    error.message,
                    true
                );

            }

        }

    }
);


// ========================================
// DOWNLOAD BANK STATEMENT PDF
// ========================================

$("downloadPdf").addEventListener(
    "click", async () => {

        if (!available()) return;

        try {

            const url = statementPath(true);

            lock(true);

            message(
                "statementMessage",
                "Preparing PDF..."
            );

            const response = await request(url);

            if (!response.ok) {

                throw new Error(
                    `PDF request failed (${response.status})`
                );

            }

            if (
                !response.headers
                    .get("content-type")
                    ?.includes("application/pdf")
            ) {

                throw new Error(
                    "Server did not return a PDF"
                );

            }

            const blob = await response.blob();

            const objectUrl =
                URL.createObjectURL(blob);

            const link = document.createElement("a");

            link.href = objectUrl;

            link.download =

                `BankX-${account.account_number}-statement.pdf`;

            document.body.append(link);

            link.click();

            link.remove();

            setTimeout(() => {

                URL.revokeObjectURL(objectUrl);

            }, 10000);

            message(
                "statementMessage",
                "PDF download requested"
            );

        } catch (error) {

            message(
                "statementMessage",
                error.message,
                true
            );

        } finally {

            lock(false);

        }

    }
);


// ========================================
// LOGOUT BUTTON
// ========================================

$("logoutButton").addEventListener("click", logout);


// ========================================
// DEPOSIT, WITHDRAW AND TRANSFER BUTTONS
// ========================================

for (const type of [
    "deposit",
    "withdraw",
    "transfer"
]) {

    $(type + "Button").addEventListener(
        "click", () => {

            openTransaction(type);

        }
    );

}


// ========================================
// TRANSACTIONS BUTTON
// ========================================

$("transactionsButton").addEventListener(
    "click", () => {

        if (available()) {

            show("historyPanel");

            loadHistory();

        }

    }
);


// ========================================
// PASSBOOK BUTTON
// ========================================

$("passbookButton").addEventListener(
    "click", () => {

        if (available()) {

            show("passbookPanel");

            loadPassbook();

        }

    }
);


// ========================================
// STATEMENT BUTTON
// ========================================

$("statementButton").addEventListener(
    "click", () => {

        if (available()) {

            show("statementPanel");

        }

    }
);


// ========================================
// CLOSE AND CANCEL BUTTONS
// ========================================

for (const id of [

    "cancelButton",
    "closeHistory",
    "closePassbook",
    "closeStatement"

]) {

    $(id).addEventListener("click", () => {

        if (!busy) {

            show(null);

        }

    });

}


// ========================================
// FILTER AND REFRESH BUTTONS
// ========================================

$("historyFilter").addEventListener(
    "change", loadHistory
);

$("refreshHistory").addEventListener(
    "click", loadHistory
);

$("refreshPassbook").addEventListener(
    "click", loadPassbook
);


// ========================================
// DEFAULT STATEMENT DATES
// ========================================

const now = new Date();

function localDate(date) {

    return `${date.getFullYear()}-` +

        `${String(date.getMonth() + 1).padStart(2, "0")}-` +

        `${String(date.getDate()).padStart(2, "0")}`;

}

$("startDate").value = localDate(

    new Date(now.getFullYear(), now.getMonth(), 1)

);

$("endDate").value = localDate(now);


// ========================================
// START CUSTOMER DASHBOARD
// ========================================

if (!token) {

    logout();

} else {

    loadDashboard();

}
