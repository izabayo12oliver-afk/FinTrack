const loginForm = document.getElementById("loginForm");

// ------------------------------------------------------------
// SHOW / HIDE PASSWORD
// ------------------------------------------------------------

const togglePassword = document.getElementById("togglePassword");
const passwordInput = document.getElementById("password");

if (togglePassword && passwordInput) {

    togglePassword.addEventListener("click", function () {

        const isHidden = passwordInput.type === "password";

        passwordInput.type = isHidden ? "text" : "password";
        togglePassword.textContent = isHidden ? "Hide" : "Show";
    });
}


// ------------------------------------------------------------
// REMEMBER ME - prefill the saved email, if any, on page load
// ------------------------------------------------------------

const rememberMeCheckbox = document.getElementById("rememberMe");
const emailInput = document.getElementById("email");

const rememberedEmail = localStorage.getItem("fintrackRememberedEmail");

if (rememberedEmail && emailInput && rememberMeCheckbox) {

    emailInput.value = rememberedEmail;
    rememberMeCheckbox.checked = true;
}


loginForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    const emailError = document.getElementById("emailError");
    const passwordError = document.getElementById("passwordError");
    const loginMessage = document.getElementById("loginMessage");

    // Clear old messages
    emailError.textContent = "";
    passwordError.textContent = "";
    loginMessage.textContent = "";


    // -------------------------
    // Validate email
    // -------------------------

    if (email === "") {

        emailError.textContent = "Email is required";
        return;
    }

    if (!email.includes("@")) {

        emailError.textContent = "Enter a valid email address";
        return;
    }


    // -------------------------
    // Validate password
    // -------------------------

    if (password === "") {

        passwordError.textContent = "Password is required";
        return;
    }


    // -------------------------
    // Prepare login data
    // -------------------------

    const formData = new FormData();

    formData.append("email", email);
    formData.append("password", password);


    try {

        // Send login information to PHP

        const response = await fetch("api/login.php", {
            method: "POST",
            body: formData
        });


        const result = await response.json();


        // -------------------------
        // Login failed
        // -------------------------

        if (!result.success) {

            loginMessage.textContent = result.message;
            return;
        }


        // -------------------------
        // Login successful
        // -------------------------

        // Remember Me - save or clear the email for next time

        if (rememberMeCheckbox && rememberMeCheckbox.checked) {

            localStorage.setItem("fintrackRememberedEmail", email);

        } else {

            localStorage.removeItem("fintrackRememberedEmail");
        }

        localStorage.setItem("loggedIn", "true");

        localStorage.setItem(
            "currentUser",
            JSON.stringify(result.user)
        );


        // Go to dashboard

        window.location.href = "dashboard.html";


    } catch (error) {

        console.error("Login error:", error);

        loginMessage.textContent =
            "Unable to connect to the server. Please try again.";
    }

});