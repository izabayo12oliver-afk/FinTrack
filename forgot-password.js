const forgotForm = document.getElementById("forgotForm");

forgotForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const emailError = document.getElementById("emailError");
    const forgotMessage = document.getElementById("forgotMessage");

    emailError.textContent = "";

    if (email === "") {

        emailError.textContent = "Email is required";
        return;
    }

    if (!email.includes("@")) {

        emailError.textContent = "Enter a valid email address";
        return;
    }

    const submitButton = document.getElementById("submit");
    const originalLabel = submitButton.textContent;

    submitButton.disabled = true;
    submitButton.textContent = "Please wait...";

    try {

        const formData = new FormData();
        formData.append("email", email);

        const response = await fetch("api/forgot_password.php", {
            method: "POST",
            body: formData
        });

        const result = await response.json();

        if (!result.success) {

            emailError.textContent = result.message || "Something went wrong.";
            return;
        }

        // For now (no email service configured yet) we go straight
        // to the reset page using the token the server just issued.

        window.location.href =
            "reset-password.html?token=" + encodeURIComponent(result.reset_token);

    } catch (error) {

        console.error("Forgot password error:", error);
        emailError.textContent = "Unable to connect to the server. Please try again.";

    } finally {

        submitButton.disabled = false;
        submitButton.textContent = originalLabel;
    }

});
