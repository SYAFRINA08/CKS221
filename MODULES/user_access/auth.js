// Clear authentication information
function clearUserSession() {

    const keys = [
        "currentUser",
        "currentRole",
        "currentName",
        "currentImage",
        "selectedRole",
        "verifiedStudent"
    ];

    keys.forEach(key => sessionStorage.removeItem(key));

}

// Return to role selection
function redirectToLogin() {

    clearUserSession();

    window.location.replace(
        "/MODULES/user_access/user_access.html"
    );

}

// Verify user role using server session
async function requireRole(requiredRole) {

    let response;

    try {

        response = await fetch("/api/profile", {
            cache: "no-store"
        });

    } catch (error) {

        // Offline access is only for previously
        // verified students in the same browser tab
        const currentUser =
            sessionStorage.getItem("currentUser");

        const verifiedStudent =
            sessionStorage.getItem("verifiedStudent");

        if (
            requiredRole === "Student" &&
            sessionStorage.getItem("currentRole") === "Student" &&
            currentUser &&
            verifiedStudent === currentUser
        ) {

            return true;

        }

        redirectToLogin();

        return false;

    }

    if (response.ok) {

        const user = await response.json();

        if (user.role === requiredRole) {

            rememberUser(user);

            return true;

        }

    }

    redirectToLogin();

    return false;

}

// Store verified user information
function rememberUser(user) {

    const changed =
        sessionStorage.getItem("currentUser") !== user.userName;

    sessionStorage.setItem("currentUser", user.userName);
    sessionStorage.setItem("currentRole", user.role);

    if (user.role === "Student") {

        sessionStorage.setItem(
            "currentName",
            user.displayName || "Student"
        );

        sessionStorage.setItem(
            "currentImage",
            user.image || ""
        );

        sessionStorage.setItem(
            "verifiedStudent",
            user.userName
        );

    } else {

        sessionStorage.removeItem("currentName");
        sessionStorage.removeItem("currentImage");
        sessionStorage.removeItem("verifiedStudent");

    }

    if (
        changed &&
        typeof loadPreferences === "function"
    ) {

        loadPreferences();

    }

}

// Recheck saved pages opened using the Back button
window.addEventListener("pageshow", function(event) {

    if (event.persisted) {

        window.location.reload();

    }

});