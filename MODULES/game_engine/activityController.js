
const API_URL = "/api";

let activities = [];
let currentActivity = null;
let currentQuestionIndex = 0;
let stars = 0;
let completedQuestions = new Set();

// details of the current play, sent to the Progress Tracker at the end
let playStart = 0;
let playStars = 0;
let playAnswers = []; // first try on each question

const activityContainer =
    document.getElementById("activityContainer");

const questionContainer =
    document.getElementById("questionContainer");
// Initialise Feedback & Reward Module
const rewardFeedbackContainer = document.createElement("div");
rewardFeedbackContainer.id = "rewardFeedbackContainer";

const rewardController = new window.FeedbackRewardController({
    mountEl: rewardFeedbackContainer
});
rewardController.preloadAssets([
    {
        key: "success",
        url: "../feedback_reward/assets/success.wav"
    },
    {
        key: "nudge",
        url: "../feedback_reward/assets/nudge.wav"
    }
]);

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
        activities = await loadTeacherLessons();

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

// The teacher's lesson list decides which games this student sees
async function loadTeacherLessons() {
    const response = await fetch(`${API_URL}/student/lessons`);

    if (!response.ok) {
        throw new Error("Unable to load activities.");
    }

    const now = new Date();
    const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
        .map(n => String(n).padStart(2, "0")).join("-");

    return (await response.json())
        .filter(lesson => lesson.date <= today && lesson.questions?.length)
        .map(lesson => ({
            id: lesson.id,
            title: lesson.title,
            subject: lesson.subject,
            icon: lesson.image && !lesson.image.startsWith("data:") ? lesson.image : "📘",
            picture: lesson.image?.startsWith("data:image/") ? lesson.image : "",
            color: lesson.color || "green",
            description: lesson.description || `${lesson.subject} lesson from your teacher`,
            questions: lesson.questions.map(q => ({
                id: q.id,
                question: q.text || "Look at the picture.",
                image: q.image || "",
                options: q.answers.map(a => a.text),
                correctAnswer: q.answers.find(a => a.correct)?.text,
                feedback: q.feedback || "Well done!",
                hint: q.hint || "Read the question again slowly."
            }))
        }));
}

// Teacher text is shown as text, never as HTML
function escapeText(value) {
    const box = document.createElement("div");
    box.textContent = value;
    return box.innerHTML;
}

// Display all activities
function displayActivities() {

    activityContainer.innerHTML = "";

    activities.forEach(activity => {

        const card = document.createElement("button");

        card.className = `activity-card ${escapeText(activity.color)}`;

        card.innerHTML = `
            <span class="activity-icon">
                ${activity.picture
                    ? `<img src="${activity.picture}" alt="" width="56">`
                    : escapeText(activity.icon)}
            </span>

            <h3>${escapeText(activity.title)}</h3>

            <p>${escapeText(activity.description)}</p>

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
    playStart = Date.now();
    playStars = 0;
    playAnswers = [];

    showScreen("gameScreen");

    displayQuestion();
}

// Display current question
function displayQuestion() {

    const question =
        currentActivity.questions[currentQuestionIndex];

    questionContainer.innerHTML = "";
rewardFeedbackContainer.replaceChildren();

    const questionTitle = document.createElement("h2");

    questionTitle.textContent = question.question;

    const image = document.createElement("div");

    image.className = "question-image";
    if (question.image?.startsWith("data:image/")) {
        const picture = document.createElement("img");
        picture.src = question.image;
        picture.alt = "Question picture";
        picture.style.maxWidth = "240px";
        image.append(picture);
    } else {
        image.textContent = question.image;
    }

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
    rewardFeedbackContainer,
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

const { result, metric } = rewardController.handleAnswerResult({
    childId: currentUser,
    activityId: currentActivity.id,
    questionId: String(question.id ?? currentQuestionIndex),
    isCorrect: selectedAnswer === question.correctAnswer
});

    if (!playAnswers[currentQuestionIndex]) {
        playAnswers[currentQuestionIndex] = {
            question: question.question,
            correct: selectedAnswer === question.correctAnswer
        };
    }

    if (selectedAnswer === question.correctAnswer) {

        const questionKey =
            `${currentActivity.id}-${question.id}`;

        if (!completedQuestions.has(questionKey)) {

            completedQuestions.add(questionKey);

            stars++;
            playStars++;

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

    saveResult();

    questionContainer.innerHTML = `
        <div class="completion-box">

            <div class="completion-icon">🏆</div>

            <h2>Wonderful Work!</h2>

            <p>You completed ${escapeText(currentActivity.title)}!</p>

            <h3>⭐ ${stars} Stars</h3>

            <button onclick="showScreen('homeScreen')">
                Back to Home
            </button>

        </div>
    `;
}

// Send this play to the Progress Tracker
function saveResult() {
    const score = playAnswers.filter(a => a.correct).length;

    ProgressTracker.recordResult({
        childId: currentUser,
        activityId: currentActivity.id,
        title: currentActivity.title,
        subject: currentActivity.subject,
        score: score,
        mistakes: playAnswers.length - score,
        answers: playAnswers,
        durationSeconds: Math.round((Date.now() - playStart) / 1000),
        rewardPoints: playStars
    });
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
    if (screenID === "gameScreen") {
        window.BackgroundMusic.start(currentActivity?.subject);
    } else {
        window.BackgroundMusic.stop();
    }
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
