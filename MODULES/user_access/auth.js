// Verify user role through server session
async function requireRole(requiredRole) {

    try {

        const response = await fetch("/api/profile", {
            cache: "no-store"
        });

        if (response.ok) {

            const user = await response.json();

            if (user.role === requiredRole) {

                sessionStorage.setItem(
                    "currentUser",
                    user.userName
                );

                sessionStorage.setItem(
                    "currentRole",
                    user.role
                );

                return user;

            }

        }

    } catch (error) {

        console.error("Unable to verify user access.");

        if (sessionStorage.getItem("currentRole") === requiredRole) {

            return true;

        }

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