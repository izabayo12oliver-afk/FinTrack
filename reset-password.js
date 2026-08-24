const resetForm = document.getElementById("resetForm");

// Show/hide toggles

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

wireShowPasswordToggle("toggleNewPassword", "newPassword");
wireShowPasswordToggle("toggleConfirmNewPassword", "confirmNewPassword");


// Get the token from the URL, e.g. reset-password.html?token=abc123

const urlParams = new URLSearchParams(window.location.search);
const token = urlParams.get("token");

const resetMessage = document.getElementById("resetMessage");

if (!token) {

    resetMessage.textContent =
        "This reset link is missing its token. Please request a new one from the Forgot Password page.";
}


resetForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const newPassword = document.getElementById("newPassword").value;
    const confirmNewPassword = document.getElementById("confirmNewPassword").value;

    const newPasswordError = document.getElementById("newPasswordError");
    const confirmNewPasswordError = document.getElementById("confirmNewPasswordError");

    newPasswordError.textContent = "";
    confirmNewPasswordError.textContent = "";

    if (!token) {

        newPasswordError.textContent = "Missing reset token.";
        return;
    }

    if (newPassword === "") {

        newPasswordError.textContent = "Password is required.";
        return;
    }

    if (newPassword.length < 6) {

        newPasswordError.textContent = "Password must be at least 6 characters.";
        return;
    }

    if (newPassword !== confirmNewPassword) {

        confirmNewPasswordError.textContent = "Passwords do not match.";
        return;
    }

    const submitButton = document.getElementById("submit");
    const originalLabel = submitButton.textContent;

    submitButton.disabled = true;
    submitButton.textContent = "Saving...";

    try {

        const response = await fetch("api/reset_password.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                token: token,
                new_password: newPassword
            })
        });

        const result = await response.json();

        if (!result.success) {

            newPasswordError.textContent = result.message || "Unable to reset password.";
            return;
        }

        resetForm.style.display = "none";

        resetMessage.textContent =
            "Password updated. You can now log in with your new password.";

        setTimeout(function () {

            window.location.href = "login.html";

        }, 1500);

    } catch (error) {

        console.error("Reset password error:", error);
        newPasswordError.textContent = "Unable to connect to the server. Please try again.";

    } finally {

        submitButton.disabled = false;
        submitButton.textContent = originalLabel;
    }

});
