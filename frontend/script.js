
const loginForm = document.querySelector("form");

const emailInput = document.getElementById("email");

const passwordInput = document.getElementById("password");

const loginButton = loginForm.querySelector(
    'button[type="submit"]'
);

let message = document.getElementById("message");

// CREATE MESSAGE ELEMENT IF MISSING

if (!message) {
    message = document.createElement("p");
    message.id = "message";
    message.setAttribute("role", "status");
    loginForm.appendChild(message);
}

message.style.textAlign = "center";
message.style.marginTop = "15px";

// DISPLAY MESSAGE

function showMessage(text, success = false) {

    message.textContent = text;

    message.style.color = success
        ? "#4ade80"
        : "#f87171";

}

// LOGIN FORM

loginForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (loginButton.disabled) return;

    const email = emailInput.value.trim().toLowerCase();

    const password = passwordInput.value;

    message.textContent = "";

    // VALIDATE INPUT

    if (!email || !password) {

        showMessage("Please enter email and password");

        return;

    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {

        showMessage("Please enter a valid email address");

        return;

    }

    if (new TextEncoder().encode(password).length > 72) {

        showMessage("Invalid password length");

        return;

    }

    // DISABLE LOGIN BUTTON

    loginButton.disabled = true;

    loginButton.textContent = "Logging in...";

    let loggedIn = false;

    try {

        // CONNECT TO BACKEND

        const response = await fetch("/auth/login", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                email,
                password
            }),

            cache: "no-store"

        });

        // READ SERVER RESPONSE

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.message || "Login failed"
            );

        }

        // VALIDATE TOKEN AND USER

        if (
            typeof data.token !== "string" ||
            !data.token ||
            !data.user ||
            !["admin", "customer"].includes(data.user.role)
        ) {

            throw new Error("Invalid login response");

        }

        // SAVE LOGIN SESSION

        sessionStorage.setItem("token", data.token);

        sessionStorage.setItem("role", data.user.role);

        sessionStorage.setItem("userName", data.user.name);

        sessionStorage.setItem("userId", String(data.user.id));

        loggedIn = true;

        showMessage("Login successful! Redirecting...", true);

        passwordInput.value = "";

        // REDIRECT BASED ON USER ROLE

        setTimeout(() => {

            if (data.user.role === "admin") {

                window.location.replace("/admin.html");

            } else {

                window.location.replace("/dashboard.html");

            }

        }, 800);

    } catch (error) {

        sessionStorage.removeItem("token");
        sessionStorage.removeItem("role");
        sessionStorage.removeItem("userName");
        sessionStorage.removeItem("userId");

        if (error instanceof TypeError) {

            showMessage(
                "Cannot connect to BankX server. Please start the server."
            );

        } else {

            showMessage(error.message);

        }

    } finally {

        if (!loggedIn) {

            loginButton.disabled = false;

            loginButton.textContent = "Login";

        }

    }

});
