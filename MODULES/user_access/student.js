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
    const profileImage =
        document.getElementById("student-profile-image");

    if (currentImage) {

        profileImage.src = currentImage;

    } else {

        profileImage.hidden = true;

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

    // Stop text-to-speech
    if ("speechSynthesis" in window) {

        window.speechSynthesis.cancel();

    }

    // Remove session details
    sessionStorage.removeItem("currentUser");

    sessionStorage.removeItem("currentRole");

    sessionStorage.removeItem("currentName");

    sessionStorage.removeItem("currentImage");

    sessionStorage.removeItem("selectedRole");

    window.location.replace("user_access.html");

}