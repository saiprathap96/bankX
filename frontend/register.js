
const form = document.getElementById("registerForm");

const message = document.getElementById("message");

const registerButton =
    document.getElementById("registerButton");

form.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (registerButton.disabled) return;

    const name =
        document.getElementById("name").value.trim();

    const email =
        document.getElementById("email")
            .value.trim().toLowerCase();

    const phone =
        document.getElementById("phone").value.trim();

    const password =
        document.getElementById("password").value;

    const confirmPassword =
        document.getElementById("confirmPassword").value;

    message.style.color = "#f87171";
    message.textContent = "";

    // VALIDATE INPUT

    if (!name || !email || !phone || !password) {

        message.textContent = "All fields are required";
        return;

    }

    if (!/^\d{10}$/.test(phone)) {

        message.textContent =
            "Enter a valid 10-digit phone number";

        return;
    }

    if (
        password.length < 8 ||
        new TextEncoder().encode(password).length > 72
    ) {

        message.textContent =
            "Password must be at least 8 characters and at most 72 bytes";

        return;
    }

    if (password !== confirmPassword) {

        message.textContent = "Passwords do not match";
        return;

    }

    registerButton.disabled = true;
    registerButton.textContent = "Creating Account...";

    let registered = false;

    try {

        const response = await fetch("/auth/register", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                name,
                email,
                phone,
                password
            })

        });

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.message || "Registration failed"
            );

        }

        registered = true;

        message.style.color = "#4ade80";

        message.textContent =
            "Account created successfully! " +
            "Account Number: " +
            data.account_number +
            ". Redirecting to login...";

        form.reset();

        setTimeout(() => {

            window.location.replace("/index.html");

        }, 2500);

    } catch (error) {

        message.style.color = "#f87171";

        message.textContent = error.message;

    } finally {

        if (!registered) {
            registerButton.disabled = false;
            registerButton.textContent = "Create Account";
        }

    }

});
