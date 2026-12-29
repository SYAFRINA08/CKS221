// Select user profile

function selectRole(role) {

    sessionStorage.setItem("selectedRole", role);

    window.location.href = "login.html";

}
function openRewards() {

    window.location.href =
        "../feedback_reward/demo.html";

}