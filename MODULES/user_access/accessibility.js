// Accessibility preferences
let preferences = {};

// Each user has their own settings, because children share the tablets.
// Before login, the settings of the device are used.
function preferenceKey() {

    const user = sessionStorage.getItem("currentUser");

    return user ? "ppdk-accessibility-" + user : "ppdk-accessibility";

}

// Load saved preferences
function loadPreferences() {

    preferences = {
        contrast: false,
        dark: false,
        calm: false
    };

    try {

        // first login: start with what was chosen on the welcome page
        const saved =
            localStorage.getItem(preferenceKey()) ||
            localStorage.getItem("ppdk-accessibility") ||
            "{}";

        preferences = {
            ...preferences,
            ...JSON.parse(saved)
        };

    } catch (error) {

        console.log("Unable to load saved preferences.");

    }

    applyPreferences();

}

// Apply accessibility preferences
function applyPreferences() {

    document.body.classList.toggle(
        "high-contrast",
        preferences.contrast
    );

    document.body.classList.toggle(
        "dark-theme",
        preferences.dark
    );

    document.body.classList.toggle(
        "calm-mode",
        preferences.calm
    );

    // Update selected preference buttons
    document.querySelectorAll("[data-preference]")
        .forEach(function(button) {

            const preference = button.dataset.preference;

            button.setAttribute(
                "aria-pressed",
                String(Boolean(preferences[preference]))
            );

        });

    // Save preferences
    try {

        localStorage.setItem(
            preferenceKey(),
            JSON.stringify(preferences)
        );

    } catch (error) {

        console.log("Unable to save preferences.");

    }

}

// High Contrast
function toggleHighContrast() {

    preferences.contrast = !preferences.contrast;

    if (preferences.contrast) {

        preferences.dark = false;

    }

    applyPreferences();

}

// Dark Theme
function toggleTheme() {

    preferences.dark = !preferences.dark;

    if (preferences.dark) {

        preferences.contrast = false;

    }

    applyPreferences();

}

// Calm View
function toggleCalm() {

    preferences.calm = !preferences.calm;

    applyPreferences();

}

// Text-to-Speech
function readPage() {

    if (!("speechSynthesis" in window)) {

        alert("Text-to-Speech is not supported by this browser.");

        return;

    }

    // Stop reading when the button is pressed again
    if (window.speechSynthesis.speaking) {

        window.speechSynthesis.cancel();

        return;

    }

    const main = document.querySelector("main");

    const text = (main || document.body).innerText.trim();

    const speech = new SpeechSynthesisUtterance(text);

    speech.lang = "en-US";

    speech.rate = 0.85;

    speech.volume = 0.8;

    window.speechSynthesis.speak(speech);

}

// Stop reading when leaving a page
window.addEventListener("pagehide", function() {

    if ("speechSynthesis" in window) {

        window.speechSynthesis.cancel();

    }

});

// Apply saved preferences when the page loads
loadPreferences();