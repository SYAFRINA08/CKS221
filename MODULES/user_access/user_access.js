// Select user profile

function selectRole(role) {

    sessionStorage.setItem("selectedRole", role);

    window.location.href = "login.html";

}
