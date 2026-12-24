
let selectedRole = "";

function selectRole(role) {
    selectedRole = role;

    document.getElementById("login-section").style.display = "block";
    document.getElementById("login-title").textContent =
        role.charAt(0).toUpperCase() + role.slice(1) + " Login";

    document.getElementById("message").textContent = "";
}

document.getElementById("login-form").addEventListener("submit", function (event) {
    event.preventDefault();

    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    const user = authenticateUser(username, password, selectedRole);

    if (user) {
        document.getElementById("message").textContent =
            "Login successful! Welcome " + user.role;
            if (selectedRole === "student") {
                 window.location.href = "../game_engine/index.html";
            }
    } else {
        document.getElementById("message").textContent =
            "Invalid username or password.";
    }
});

function toggleHighContrast() {
    document.body.classList.toggle("high-contrast");
}

function toggleTheme() {
    document.body.classList.toggle("dark-theme");
}

function readPage() {
    const text = document.querySelector(".container").innerText;

    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US";

    window.speechSynthesis.speak(speech);
}
