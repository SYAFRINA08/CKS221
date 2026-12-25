
// Get selected profile
const selectedRole = sessionStorage.getItem("selectedRole");

// Check selected profile
if (selectedRole !== "Student" && selectedRole !== "Teacher") {
    window.location.replace("user_access.html");
} else {

    document.getElementById("login-title").textContent =
        selectedRole + " Login";

    // Student uses PIN instead of password
    if (selectedRole === "Student") {
        document.getElementById("password-label").textContent = "PIN";
        document.getElementById("password").inputMode = "numeric";
        document.getElementById("password").maxLength = 4;
        document.getElementById("password").pattern = "[0-9]{4}";
    }

    // Handle login
    document.getElementById("login-form").addEventListener("submit", function(event) {
        event.preventDefault();

        const username = document.getElementById("username").value.trim();
        const password = document.getElementById("password").value;

        const user = authenticateUser(username, password, selectedRole);

        if (user) {
            sessionStorage.setItem("currentUser", user.username);
            sessionStorage.setItem("currentRole", user.role);

            if (user.role === "Student") {
                window.location.href = "student_home.html";
            } else {
                window.location.href = "teacher_dashboard.html";
            }
        } else {
            document.getElementById("message").textContent =
                "Please check your login details.";

            document.getElementById("password").value = "";
            document.getElementById("password").focus();
        }
    });
}

// Return to profile selection
function goBack() {
    sessionStorage.removeItem("selectedRole");
    window.location.href = "user_access.html";
}
