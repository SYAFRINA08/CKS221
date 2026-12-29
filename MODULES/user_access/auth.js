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

        console.log("Unable to verify user access.");

    }

    window.location.replace(
        "/MODULES/user_access/user_access.html"
    );

    return false;

}