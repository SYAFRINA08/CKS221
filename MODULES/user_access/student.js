// Load authenticated student profile
async function showStudent() {

    if (!(await requireRole("Student"))) {

        return;

    }

    const currentName =
        sessionStorage.getItem("currentName");

    const currentImage =
        sessionStorage.getItem("currentImage");

    document.getElementById("student-greeting")
        .textContent =
        "Hello, " + (currentName || "Student") + "!";

    const profileImage =
        document.getElementById("student-profile-image");

    if (currentImage) {

        profileImage.src = currentImage;

    } else {

        profileImage.hidden = true;

    }

}

showStudent();

// Open learning activities
function openLearning() {

    window.location.href =
        "../game_engine/index.html";

}

// Open rewards
function openRewards() {

    window.location.href =
        "../game_engine/index.html#rewards";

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

    // Clear authentication information
    clearUserSession();

    window.location.replace("user_access.html");

}