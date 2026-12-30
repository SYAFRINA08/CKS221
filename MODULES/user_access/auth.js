// Check user role through server
async function requireRole(requiredRole) {

    try {

        const response = await fetch("/api/profile");

        if (response.ok) {

            const user = await response.json();

            if (user.role === requiredRole) {

                return true;

            }

        }

    } catch (error) {

        // No connection: keep a user who already logged in on this tab.
        // The server still checks the role before it gives any data.
        console.log("Unable to verify user access.");

        if (sessionStorage.getItem("currentRole") === requiredRole) {

            return true;

        }

    }

    window.location.replace(
        "/MODULES/user_access/user_access.html"
    );

    return false;

}