// Check user access based on role
function requireRole(requiredRole) {

    const currentUser =
        sessionStorage.getItem("currentUser");

    const currentRole =
        sessionStorage.getItem("currentRole");

    if (!currentUser || currentRole !== requiredRole) {

        window.location.replace(
            "../user_access/user_access.html"
        );

        return false;
    }

    return true;
}