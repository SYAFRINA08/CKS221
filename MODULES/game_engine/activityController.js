
const API_URL = "/api";

let activities = [];
let currentActivity = null;
let currentQuestionIndex = 0;
let stars = 0;

// details of the current play, sent to the Progress Tracker at the end
let playStart = 0;
let playStars = 0;
let playAnswers = []; // first try on each question

const activityContainer =
    document.getElementById("activityContainer");

const questionContainer =
    document.getElementById("questionContainer");

// Filled using the verified server profile, not a client-supplied ID.
let currentUser = null;
let rewardController = null;
let attemptIndex = 0;
let playPoints = 0;

function setupRewards() {
    rewardController = new window.FeedbackRewardController();
    const ledger = rewardController.service.ledger;
    // Preserve old locally earned stars, migrating each unique question once.
    let old = {};
    try { old = JSON.parse(localStorage.getItem("sunnyTrailProgress_" + currentUser) || "{}"); } catch {}
    for (const id of new Set(Array.isArray(old.completedQuestions) ? old.completedQuestions : [])) {
        if (typeof id === "string" && id && !ledger.hasReward(currentUser, id)) {
            ledger.recordReward({ childId: currentUser, activityId: "legacy",
                rewardId: id, deltaPoints: 10, stars: 1 });
        }
    }
    const earned = ledger.getUserLedger(currentUser);
    ledger.unlockMilestones(currentUser,
        window.MilestoneGenerator.evaluateMilestones(earned.points, earned.milestones.map(m => m.id)));
    stars = earned.stars;
    rewardController.preloadAssets([
        { key: "success", url: "../feedback_reward/assets/success.wav" },
        { key: "nudge", url: "../feedback_reward/assets/nudge.wav" }
    ]);
}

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
    playPoints = 0;
    playAnswers = [];

    showScreen("gameScreen");

    displayQuestion();
}

// Display current question
function displayQuestion() {

    const question =
        currentActivity.questions[currentQuestionIndex];

    questionContainer.innerHTML = "";
    attemptIndex = 0;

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

    if (!playAnswers[currentQuestionIndex]) {
        playAnswers[currentQuestionIndex] = {
            question: question.question,
            correct: selectedAnswer === question.correctAnswer
        };
    }

    const correct = selectedAnswer === question.correctAnswer;
    rewardController.mountEl = feedback;
    rewardController.audio.muted = document.body.classList.contains("calm-mode");
    const { result } = rewardController.handleAnswerResult({
        childId: currentUser, activityId: currentActivity.id,
        questionId: question.id, isCorrect: correct, attemptIndex: attemptIndex++
    });

    if (correct) {
        if (result.status === "reward") {
            playStars++;
            playPoints += result.pointsAwarded;
        }
        stars = result.totalStars;
        selectedButton.classList.add("correct");
        allButtons.forEach(button => { button.disabled = true; });
        document.querySelector(".continue-button").hidden = false;
        updateStars();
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
        rewardPoints: playStars, // keep existing dashboard star unit
        pointsEarned: playPoints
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

// Navigation
function showScreen(screenID) {
    document.querySelectorAll(".screen").forEach(screen => {
        screen.hidden = true;
    });

    document.getElementById(screenID).hidden = false;

    if (screenID === "rewardsScreen") {
        updateStars();
        if (rewardController && currentUser) {
            const ledger = rewardController.service.ledger.getUserLedger(currentUser);
            document.getElementById("rewardPoints").textContent = ledger.points;
            const list = document.getElementById("rewardMilestones");
            list.replaceChildren();
            for (const m of ledger.milestones) {
                const item = document.createElement("li");
                item.textContent = m.label;
                list.appendChild(item);
            }
        }
    }

    window.scrollTo(0, 0);
}

// Wait for role verification before loading activities or rewards.
document.addEventListener("DOMContentLoaded", async () => {
    const user = await requireRole("Student");
    if (!user) return;
    currentUser = user.userName;
    setupRewards();
    updateStars();
    showScreen(new URLSearchParams(window.location.search).get("view") === "rewards"
        ? "rewardsScreen" : "homeScreen");
    loadActivities();
    ProgressTracker.syncToCloud();
});
