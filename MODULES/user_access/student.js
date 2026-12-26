<script src="student.js"></script>
<script src="accessibility.js"></script>
// Get student details from login
const currentUser = sessionStorage.getItem("currentUser");
const currentRole = sessionStorage.getItem("currentRole");
const currentName = sessionStorage.getItem("currentName");
const currentImage = sessionStorage.getItem("currentImage");

// Check student access
if (!currentUser || currentRole !== "Student") {

    window.location.replace("user_access.html");

} else {

    // Display student name
    document.getElementById("student-greeting").textContent =
        "Hello, " + (currentName || "Student") + "!";

    // Display student profile picture
    if (currentImage) {
        document.getElementById("student-profile-image").src =
            currentImage;
    } else {
        document.getElementById("student-profile-image").hidden = true;
    }

}

// Open learning activities
function openLearning() {
    window.location.href = "../game_engine/index.html";
}

// Open rewards
function openRewards() {
    document.getElementById("message").textContent =
        "Rewards are coming soon.";
}

// Logout
function logout() {

    window.speechSynthesis.cancel();

    sessionStorage.removeItem("currentUser");
    sessionStorage.removeItem("currentRole");
    sessionStorage.removeItem("currentName");
    sessionStorage.removeItem("currentImage");
    sessionStorage.removeItem("selectedRole");

    window.location.replace("user_access.html");
}