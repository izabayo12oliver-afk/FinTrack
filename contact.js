const contactForm = document.getElementById("contactForm");

if (contactForm) {

    contactForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const subject = document.getElementById("subject").value.trim();
        const message = document.getElementById("message").value.trim();

        const status = document.getElementById("contactStatus");
        const submitButton = contactForm.querySelector("button[type='submit']");

        status.textContent = "";
        status.style.color = "";

        if (name === "" || email === "" || message === "") {

            status.textContent = "Please fill in your name, email, and message.";
            status.style.color = "#ef5350";
            return;
        }

        if (!email.includes("@")) {

            status.textContent = "Enter a valid email address.";
            status.style.color = "#ef5350";
            return;
        }

        const originalLabel = submitButton.textContent;
        submitButton.disabled = true;
        submitButton.textContent = "Sending...";

        try {

            const formData = new FormData();
            formData.append("name", name);
            formData.append("email", email);
            formData.append("subject", subject);
            formData.append("message", message);

            const response = await fetch("api/contact.php", {
                method: "POST",
                body: formData
            });

            const result = await response.json();

            if (!result.success) {

                status.textContent = result.message || "Something went wrong. Please try again.";
                status.style.color = "#ef5350";
                return;
            }

            status.textContent = "Message sent. Thanks for reaching out - I'll get back to you soon.";
            status.style.color = "#16b364";
            contactForm.reset();

        } catch (error) {

            console.error("Contact form error:", error);
            status.textContent = "Unable to connect to the server. Please try again.";
            status.style.color = "#ef5350";

        } finally {

            submitButton.disabled = false;
            submitButton.textContent = originalLabel;
        }
    });
}
