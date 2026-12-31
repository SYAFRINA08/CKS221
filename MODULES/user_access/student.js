// Check student access, then show the student's details
async function showStudent() {

    if (!(await requireRole("Student"))) {

        return;

    }

    document.getElementById("student-greeting").textContent =
        "Hello, " + (sessionStorage.getItem("currentName") || "Student") + "!";

    const profileImage =
        document.getElementById("student-profile-image");

    const currentImage = sessionStorage.getItem("currentImage");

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

    window.location.href = "../game_engine/index.html#rewards";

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
