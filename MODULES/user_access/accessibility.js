
// Load saved accessibility preference
const savedTheme = localStorage.getItem("theme");

if (savedTheme) {
    document.body.classList.add(savedTheme);
}

// High contrast mode
function toggleHighContrast() {
    const enabled = document.body.classList.contains("high-contrast");

    document.body.classList.remove("dark-theme", "high-contrast");

    if (!enabled) {
        document.body.classList.add("high-contrast");
        localStorage.setItem("theme", "high-contrast");
    } else {
        localStorage.removeItem("theme");
    }
}

// Dark theme
function toggleTheme() {
    const enabled = document.body.classList.contains("dark-theme");

    document.body.classList.remove("high-contrast", "dark-theme");

    if (!enabled) {
        document.body.classList.add("dark-theme");
        localStorage.setItem("theme", "dark-theme");
    } else {
        localStorage.removeItem("theme");
    }
}

// Read page content
function readPage() {
    window.speechSynthesis.cancel();

    const text = document.querySelector(".container").innerText;
    const speech = new SpeechSynthesisUtterance(text);

    speech.lang = "en-US";
    speech.rate = 0.8;

    window.speechSynthesis.speak(speech);
}
