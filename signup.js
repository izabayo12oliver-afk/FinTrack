const registerForm = document.getElementById("registerForm");

// ------------------------------------------------------------
// SHOW / HIDE PASSWORD (both fields)
// ------------------------------------------------------------

function wireShowPasswordToggle(toggleId, inputId) {

    const toggle = document.getElementById(toggleId);
    const input = document.getElementById(inputId);

    if (!toggle || !input) return;

    toggle.addEventListener("click", function () {

        const isHidden = input.type === "password";

        input.type = isHidden ? "text" : "password";
        toggle.textContent = isHidden ? "Hide" : "Show";
    });
}

wireShowPasswordToggle("togglePassword", "password");
wireShowPasswordToggle("toggleConfirmPassword", "confirmPassword");


registerForm.addEventListener("submit", async function (event) {

    event.preventDefault();


    // Get values

    const fullName =
        document.getElementById("fullName").value.trim();

    const email =
        document.getElementById("email").value.trim();

    const phone =
        document.getElementById("phone").value.trim();

    const password =
        document.getElementById("password").value;

    const confirmPassword =
        document.getElementById("confirmPassword").value;

    const terms =
        document.getElementById("terms").checked;


    const message =
        document.getElementById("registerMessage");


    // Clear messages

    document.getElementById("fullNameError").textContent = "";
    document.getElementById("emailError").textContent = "";
    document.getElementById("phoneError").textContent = "";
    document.getElementById("passwordError").textContent = "";
    document.getElementById("confirmPasswordError").textContent = "";
    document.getElementById("termsError").textContent = "";

    message.textContent = "";


    // Full name

    if (fullName === "") {

        document.getElementById("fullNameError").textContent =
            "Full name is required.";

        return;
    }


    // Email

    if (email === "") {

        document.getElementById("emailError").textContent =
            "Email is required.";

        return;
    }

    if (!email.includes("@")) {

        document.getElementById("emailError").textContent =
            "Enter a valid email address.";

        return;
    }


    // Phone

    if (phone === "") {

        document.getElementById("phoneError").textContent =
            "Phone number is required.";

        return;
    }


    // Password

    if (password === "") {

        document.getElementById("passwordError").textContent =
            "Password is required.";

        return;
    }

    if (password.length < 6) {

        document.getElementById("passwordError").textContent =
            "Password must be at least 6 characters.";

        return;
    }


    // Confirm password

    if (confirmPassword === "") {

        document.getElementById("confirmPasswordError").textContent =
            "Please confirm your password.";

        return;
    }

    if (password !== confirmPassword) {

        document.getElementById("confirmPasswordError").textContent =
            "Passwords do not match.";

        return;
    }


    // Terms

    if (!terms) {

        document.getElementById("termsError").textContent =
            "You must agree to the Terms & Conditions.";

        return;
    }


    // Everything is valid

    message.textContent = "Creating your account...";


    try {

        const formData = new FormData(registerForm);


        const response = await fetch(
            "api/register.php",
            {
                method: "POST",
                body: formData
            }
        );


        const result = await response.json();


        if (result.success) {

            message.textContent =
                "Account created successfully!";


            setTimeout(function () {

                window.location.href =
                    "dashboard.html";

            }, 1000);


        } else {

            message.textContent =
                result.message ||
                "Registration failed.";

        }


    } catch (error) {

        console.error("Registration error:", error);

        message.textContent =
            "Unable to connect to the server.";

    }

});