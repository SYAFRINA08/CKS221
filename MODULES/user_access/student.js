// Load authenticated student profile
async function loadStudent() {

    const user = await requireRole("Student");

    if (!user) {

        return;

    }

    // Display student name
    document.getElementById("student-greeting")
        .textContent =
        "Hello, " + (user.displayName || "Student") + "!";

    // Display student profile picture
    const profileImage =
        document.getElementById("student-profile-image");

    if (user.image) {

        profileImage.src = user.image;

    } else {

        profileImage.hidden = true;

    }

}

loadStudent();

// Open learning activities
function openLearning() {

    window.location.href =
        "../game_engine/index.html";

}

// Open rewards
function openRewards() {

    window.location.href =
        "../game_engine/index.html?view=rewards";

}

// Logout
async function logout() {

    try {

        const response = await fetch("/api/logout", {

            method: "POST"

        });

        if (!response.ok) {

            throw new Error("Logout failed.");

        }

    } catch (error) {

        document.getElementById("message").textContent =
            "Unable to logout. Please try again.";

        return;

    }

    // Stop text-to-speech
    if ("speechSynthesis" in window) {

        window.speechSynthesis.cancel();

    }

    // Remove session information
    sessionStorage.removeItem("currentUser");
    sessionStorage.removeItem("currentRole");
    sessionStorage.removeItem("currentName");
    sessionStorage.removeItem("currentImage");
    sessionStorage.removeItem("selectedRole");

    window.location.replace("user_access.html");

}