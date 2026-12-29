
const API_URL = "http://localhost:3000/api";

let activities = [];
let currentActivity = null;
let currentQuestionIndex = 0;
let stars = 0;
let completedQuestions = new Set();

const activityContainer =
    document.getElementById("activityContainer");

const questionContainer =
    document.getElementById("questionContainer");

// Read the logged-in username from sessionStorage (set by login.js)
const currentUser =
    sessionStorage.getItem("currentUser") ||
    localStorage.getItem("currentUser") ||
    "guest";

const progressKey = `sunnyTrailProgress_${currentUser}`;

// Load saved progress for THIS user only
const savedProgress = JSON.parse(
    localStorage.getItem(progressKey) || "{}"
);

stars = savedProgress.stars || 0;

completedQuestions = new Set(
    savedProgress.completedQuestions || []
);

// Load activities from backend
async function loadActivities() {
    try {
        const response = await fetch(`${API_URL}/activities`);

        if (!response.ok) {
            throw new Error("Unable to load activities.");
        }

        const data = await response.json();

        activities = data.activities;

        displayActivities();

        updateStars();

    } catch (error) {
        console.error(error);

        activityContainer.innerHTML = `
            <div class="error-message">
                <h3>🌧️ Oops!</h3>
                <p>We cannot load the activities right now.</p>
                <button onclick="loadActivities()">
                    Try Again
                </button>
            </div>
        `;
    }
}

// Display all activities
function displayActivities() {

    activityContainer.innerHTML = "";

    activities.forEach(activity => {

        const card = document.createElement("button");

        card.className = `activity-card ${activity.color}`;

        card.innerHTML = `
            <span class="activity-icon">
                ${activity.icon}
            </span>

            <h3>${activity.title}</h3>

            <p>${activity.description}</p>

            <span class="play-label">
                Let's Play! →
            </span>
        `;

        card.addEventListener("click", () => {
            startActivity(activity.id);
        });

        activityContainer.appendChild(card);
    });
}

// Start selected activity
function startActivity(activityID) {

    currentActivity = activities.find(
        activity => activity.id === activityID
    );

    if (!currentActivity) return;

    currentQuestionIndex = 0;

    showScreen("gameScreen");

    displayQuestion();
}

// Display current question
function displayQuestion() {

    const question =
        currentActivity.questions[currentQuestionIndex];

    questionContainer.innerHTML = "";

    const questionTitle = document.createElement("h2");

    questionTitle.textContent = question.question;

    const image = document.createElement("div");

    image.className = "question-image";
    image.textContent = question.image;

    const instruction = document.createElement("p");

    instruction.textContent = "Choose one answer.";

    const optionsContainer = document.createElement("div");

    optionsContainer.className = "answer-options";

    question.options.forEach(option => {

        const button = document.createElement("button");

        button.className = "answer-button";
        button.textContent = option;

        button.addEventListener("click", () => {
            checkAnswer(option, button);
        });

        optionsContainer.appendChild(button);
    });

    const feedback = document.createElement("div");

    feedback.id = "feedback";
    feedback.setAttribute("role", "status");
    feedback.setAttribute("aria-live", "polite");

    const hintButton = document.createElement("button");

    hintButton.textContent = "💡 Show Hint";
    hintButton.className = "hint-button";

    hintButton.addEventListener("click", () => {
        showHint(question.hint);
    });

    const readButton = document.createElement("button");

    readButton.textContent = "🔊 Read Question";
    readButton.className = "hint-button";

    readButton.addEventListener("click", () => {
        readText(question.question);
    });

    const nextButton = document.createElement("button");

    nextButton.textContent = "Continue →";
    nextButton.className = "continue-button";
    nextButton.hidden = true;

    nextButton.addEventListener("click", nextQuestion);

    const progress = document.createElement("p");

    progress.textContent =
        `Question ${currentQuestionIndex + 1} of ${
            currentActivity.questions.length
        }`;

    questionContainer.append(
        progress,
        questionTitle,
        image,
        instruction,
        optionsContainer,
        feedback,
        hintButton,
        readButton,
        nextButton
    );
}

// Check answer
function checkAnswer(selectedAnswer, selectedButton) {

    const question =
        currentActivity.questions[currentQuestionIndex];

    const feedback = document.getElementById("feedback");

    const allButtons =
        document.querySelectorAll(".answer-button");

    if (selectedAnswer === question.correctAnswer) {

        const questionKey =
            `${currentActivity.id}-${question.id}`;

        if (!completedQuestions.has(questionKey)) {

            completedQuestions.add(questionKey);

            stars++;

            saveProgress();
        }

        feedback.textContent =
            `🌟 ${question.feedback}`;

        feedback.className = "success-feedback";

        selectedButton.classList.add("correct");

        allButtons.forEach(button => {
            button.disabled = true;
        });

        document.querySelector(".continue-button").hidden = false;

        updateStars();

    } else {

        feedback.textContent =
            "Good try! You can try again. 💚";

        feedback.className = "try-feedback";
    }
}

// Display hint
function showHint(hint) {

    const feedback = document.getElementById("feedback");

    feedback.textContent = `💡 Hint: ${hint}`;

    feedback.className = "hint-feedback";
}

// Text to speech
function readText(text) {

    if (!("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(text);

    speech.rate = 0.85;
    speech.lang = "en-US";

    window.speechSynthesis.speak(speech);
}

// Move to next question
function nextQuestion() {

    currentQuestionIndex++;

    if (
        currentQuestionIndex <
        currentActivity.questions.length
    ) {

        displayQuestion();

    } else {

        showCompletion();
    }
}

// Activity completion
function showCompletion() {

    questionContainer.innerHTML = `
        <div class="completion-box">

            <div class="completion-icon">🏆</div>

            <h2>Wonderful Work!</h2>

            <p>You completed ${currentActivity.title}!</p>

            <h3>⭐ ${stars} Stars</h3>

            <button onclick="showScreen('homeScreen')">
                Back to Home
            </button>

        </div>
    `;
}

// Update stars
function updateStars() {
    document.getElementById("starCount").textContent = stars;

    const rewardStars = document.getElementById("rewardStars");
    if (rewardStars) {
        rewardStars.textContent = stars;
    }
}

//Save Progress
function saveProgress() {
    localStorage.setItem(
        progressKey,
        JSON.stringify({
            stars: stars,
            completedQuestions: [...completedQuestions]
        })
    );
}

// Navigation
function showScreen(screenID) {
    document.querySelectorAll(".screen").forEach(screen => {
        screen.hidden = true;
    });

    document.getElementById(screenID).hidden = false;

    if (screenID === "rewardsScreen") {
        updateStars();
    }

    window.scrollTo(0, 0);
}

// Load activities when page opens
document.addEventListener("DOMContentLoaded", () => {

    loadActivities();

    showScreen("homeScreen");
});
