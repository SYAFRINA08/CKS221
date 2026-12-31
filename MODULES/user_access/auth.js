// Verify user role through server session
async function requireRole(requiredRole) {

    let user = null;

    try {

        const response = await fetch("/api/profile", {
            cache: "no-store"
        });

        if (response.ok) {

            user = await response.json();

        }

    } catch (error) {

        console.log("Unable to verify user access.");

        // No connection: someone already logged in on this page may go on
        // with the saved copy. The server still checks every request.
        if (sessionStorage.getItem("currentRole") === requiredRole) {

            return true;

        }

    }

    if (user && user.role === requiredRole) {

        rememberUser(user);

        return true;

    }

    sessionStorage.removeItem("currentUser");
    sessionStorage.removeItem("currentRole");
    sessionStorage.removeItem("currentName");
    sessionStorage.removeItem("currentImage");

    window.location.replace(
        "/MODULES/user_access/user_access.html"
    );

    return null;

}

// A new tab has an empty sessionStorage, so fill it from the server's session.
// Without this, results would be saved under "guest".
function rememberUser(user) {

    const changed =
        sessionStorage.getItem("currentUser") !== user.userName;

    sessionStorage.setItem("currentUser", user.userName);
    sessionStorage.setItem("currentRole", user.role);

    if (user.role === "Student") {

        sessionStorage.setItem("currentName", user.displayName);
        sessionStorage.setItem("currentImage", user.image);

    }

    if (changed && typeof loadPreferences === "function") {

        loadPreferences();

    }

}

// The Back button can show a saved page after logout, so check again
window.addEventListener("pageshow", function(event) {

    if (event.persisted) {

        window.location.reload();

    }

});
