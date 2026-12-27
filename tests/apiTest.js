
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const BASE_URL = "http://127.0.0.1:3000";

const suffix = crypto.randomUUID();
const password = crypto.randomBytes(18).toString("hex");

const email = `test-${suffix}@example.com`;
const receiverEmail = `receiver-${suffix}@example.com`;

let token;
let receiverToken;
let accountNumber;
let receiverAccount;

let passed = 0;
let failed = 0;

// ========================================
// API REQUEST
// ========================================

async function request(
    path,
    method = "GET",
    body = null,
    auth = null
) {
    const headers = {
        "Content-Type": "application/json"
    };

    if (auth) {
        headers.Authorization = `Bearer ${auth}`;
    }

    const response = await fetch(BASE_URL + path, {
        method,
        headers,
        body: body === null
            ? undefined
            : JSON.stringify(body),
        signal: AbortSignal.timeout(15000)
    });

    const text = await response.text();

    let data;

    try {
        data = JSON.parse(text);
    } catch {
        data = text;
    }

    return {
        status: response.status,
        data
    };
}

// ========================================
// TEST FUNCTION
// ========================================

async function test(name, callback) {
    try {
        await callback();

        passed++;
        console.log("PASS:", name);

    } catch (error) {
        failed++;
        console.log("FAIL:", name);
        console.log("Reason:", error.message);

        if (error.cause) {
            console.log("Cause:", error.cause.message);
        }
    }
}

// ========================================
// STATUS CHECK
// ========================================

function checkStatus(result, expected) {
    assert.equal(
        result.status,
        expected,
        `Expected ${expected}, received ${result.status}: ${
            result.data?.message || ""
        }`
    );
}

// ========================================
// FINAL REPORT
// ========================================

function report() {
    const total = passed + failed;

    console.log("==============================");
    console.log("BANKX TEST REPORT");
    console.log("==============================");

    console.log("Total Tests:", total);
    console.log("Passed:", passed);
    console.log("Failed:", failed);

    console.log(
        "Success Rate:",
        (total ? Math.round(passed / total * 100) : 0) + "%"
    );

    if (failed === 0 && passed === 20) {
        console.log("ALL TESTS PASSED SUCCESSFULLY");
    } else {
        console.log("TESTING INCOMPLETE OR FAILED");
        process.exitCode = 1;
    }

    console.log("==============================");
}

// ========================================
// RUN ALL TESTS
// ========================================

async function runTests() {

    console.log("==============================");
    console.log("BANKX AUTOMATED API TESTING");
    console.log("==============================");

    // 1. CUSTOMER REGISTRATION

    await test("Customer Registration", async () => {

        const result = await request(
            "/auth/register",
            "POST",
            {
                name: "BankX Test Customer",
                email,
                phone: "9000000001",
                password
            }
        );

        checkStatus(result, 201);
    });

    // 2. CUSTOMER LOGIN

    await test("Customer Login", async () => {

        const result = await request(
            "/auth/login",
            "POST",
            { email, password }
        );

        checkStatus(result, 200);

        token = result.data.token;

        assert.ok(token);
    });

    if (!token) {
        report();
        return;
    }

    // 3. CUSTOMER PROFILE

    await test("Customer Profile", async () => {

        const result = await request(
            "/auth/profile",
            "GET",
            null,
            token
        );

        checkStatus(result, 200);

        assert.equal(result.data.user.email, email);
    });

    // 4. MY ACCOUNTS

    await test("My Accounts", async () => {

        const result = await request(
            "/accounts/my-accounts",
            "GET",
            null,
            token
        );

        checkStatus(result, 200);

        const accounts = Array.isArray(result.data)
            ? result.data
            : result.data.accounts;

        assert.ok(accounts?.length);

        accountNumber = accounts[0].account_number;

        assert.ok(accountNumber);
        assert.equal(accounts[0].balance, 0);
    });

    if (!accountNumber) {
        report();
        return;
    }

    // 5. DEPOSIT RS.1000

    await test("Deposit Rs.1000", async () => {

        const result = await request(
            "/accounts/deposit",
            "POST",
            {
                account_number: accountNumber,
                amount: 100000
            },
            token
        );

        checkStatus(result, 200);

        assert.equal(result.data.balance, 100000);
    });

    // 6. WITHDRAW RS.200

    await test("Withdraw Rs.200", async () => {

        const result = await request(
            "/accounts/withdraw",
            "POST",
            {
                account_number: accountNumber,
                amount: 20000
            },
            token
        );

        checkStatus(result, 200);

        assert.equal(result.data.balance, 80000);
    });

    // 7. CREATE RECEIVER ACCOUNT

    await test("Create Receiver Account", async () => {

        const result = await request(
            "/auth/register",
            "POST",
            {
                name: "BankX Test Receiver",
                email: receiverEmail,
                phone: "9000000002",
                password
            }
        );

        checkStatus(result, 201);

        const login = await request(
            "/auth/login",
            "POST",
            {
                email: receiverEmail,
                password
            }
        );

        checkStatus(login, 200);

        receiverToken = login.data.token;

        assert.ok(receiverToken);

        const response = await request(
            "/accounts/my-accounts",
            "GET",
            null,
            receiverToken
        );

        checkStatus(response, 200);

        const accounts = Array.isArray(response.data)
            ? response.data
            : response.data.accounts;

        assert.ok(accounts?.length);

        receiverAccount = accounts[0].account_number;

        assert.ok(receiverAccount);

        assert.notEqual(
            receiverAccount,
            accountNumber
        );

        assert.equal(accounts[0].balance, 0);
    });

    // 8. MONEY TRANSFER - FIXED

    await test("Transfer Rs.100", async () => {

        assert.ok(receiverAccount);
        assert.ok(receiverToken);

        const result = await request(
            "/accounts/transfer",
            "POST",
            {
                from_account: accountNumber,
                to_account: receiverAccount,
                amount: 10000
            },
            token
        );

        checkStatus(result, 200);

        assert.equal(
            result.data.sender_balance,
            70000
        );

        // Verify actual sender balance

        const sender = await request(
            `/accounts/${accountNumber}`,
            "GET",
            null,
            token
        );

        checkStatus(sender, 200);

        assert.equal(sender.data.balance, 70000);

        // Verify actual receiver balance

        const receiver = await request(
            `/accounts/${receiverAccount}`,
            "GET",
            null,
            receiverToken
        );

        checkStatus(receiver, 200);

        assert.equal(receiver.data.balance, 10000);
    });

    // 9. CHECK ACCOUNT BALANCE - FIXED

    await test("Check Account Balance", async () => {

        const result = await request(
            `/accounts/${accountNumber}`,
            "GET",
            null,
            token
        );

        checkStatus(result, 200);

        assert.equal(result.data.balance, 70000);
    });

    // 10. TRANSACTION HISTORY

    await test("Transaction History", async () => {

        const result = await request(
            "/transactions/filter",
            "GET",
            null,
            token
        );

        checkStatus(result, 200);
    });

    // 11. DIGITAL PASSBOOK

    await test("Digital Passbook", async () => {

        const result = await request(
            `/passbook/${accountNumber}`,
            "GET",
            null,
            token
        );

        checkStatus(result, 200);
    });

    // 12. BANK STATEMENT

    const today = new Date()
        .toISOString()
        .slice(0, 10);

    const dates =
        `?start_date=${today}&end_date=${today}`;

    await test("Bank Statement", async () => {

        const result = await request(
            `/statements/${accountNumber}${dates}`,
            "GET",
            null,
            token
        );

        checkStatus(result, 200);
    });

    // 13. PDF STATEMENT DOWNLOAD

    await test("PDF Statement Download", async () => {

        const response = await fetch(
            BASE_URL +
            `/statements/pdf/${accountNumber}${dates}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                },
                signal: AbortSignal.timeout(15000)
            }
        );

        assert.equal(response.status, 200);

        assert.ok(
            response.headers
                .get("content-type")
                ?.includes("application/pdf")
        );

        const pdf = Buffer.from(
            await response.arrayBuffer()
        );

        assert.equal(
            pdf.subarray(0, 5).toString(),
            "%PDF-"
        );
    });

    // 14. REJECT NEGATIVE DEPOSIT

    await test("Reject Negative Deposit", async () => {

        const result = await request(
            "/accounts/deposit",
            "POST",
            {
                account_number: accountNumber,
                amount: -500
            },
            token
        );

        checkStatus(result, 400);
    });

    // 15. REJECT INSUFFICIENT BALANCE

    await test("Reject Insufficient Balance", async () => {

        const result = await request(
            "/accounts/withdraw",
            "POST",
            {
                account_number: accountNumber,
                amount: 999999999
            },
            token
        );

        checkStatus(result, 400);
    });

    // 16. REJECT SELF TRANSFER

    await test("Reject Self Transfer", async () => {

        const result = await request(
            "/accounts/transfer",
            "POST",
            {
                from_account: accountNumber,
                to_account: accountNumber,
                amount: 100
            },
            token
        );

        checkStatus(result, 400);
    });

    // 17. REJECT MISSING TOKEN

    await test("Reject Missing Token", async () => {

        const result = await request(
            "/accounts/my-accounts"
        );

        checkStatus(result, 401);
    });

    // 18. REJECT INVALID TOKEN

    await test("Reject Invalid Token", async () => {

        const result = await request(
            "/accounts/my-accounts",
            "GET",
            null,
            "invalid-token"
        );

        checkStatus(result, 401);
    });

    // 19. ADMIN API PROTECTION

    await test("Block Customer from Admin API", async () => {

        const result = await request(
            "/admin/stats",
            "GET",
            null,
            token
        );

        checkStatus(result, 403);
    });

    // 20. CUSTOMER RECORD PROTECTION

    await test("Protect Customer Records", async () => {

        const result = await request(
            "/customers",
            "GET",
            null,
            token
        );

        checkStatus(result, 403);
    });

    // FINAL TEST REPORT

    report();
}

// ========================================
// START TESTING
// ========================================

runTests().catch(error => {
    console.error("Testing Error:", error.message);
    process.exitCode = 1;
});
