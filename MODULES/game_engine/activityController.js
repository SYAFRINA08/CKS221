const API_URL = "/api";

const LESSON_CACHE = "ppdk-student-lessons-v1";

let currentUser = null;
let activities = [];
let currentActivity = null;
let currentQuestionIndex = 0;

let feedbackController = null;

let playStart = 0;
let playPoints = 0;
let playAnswers = [];

let attemptIndex = 0;
let completionStarted = false;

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


// ==============================
// OFFLINE LESSON CACHE
// ==============================

function lessonCacheKey() {

    return "/offline-lessons/" +
        encodeURIComponent(currentUser);

}

// Save lessons locally for the authenticated student
async function saveCachedLessons(lessons) {

    try {

        const cache = await caches.open(LESSON_CACHE);

        await cache.put(
            lessonCacheKey(),
            new Response(JSON.stringify(lessons), {
                headers: {
                    "Content-Type": "application/json"
                }
            })
        );

    } catch (error) {

        console.warn("Unable to cache lessons.", error);

    }

}

// Retrieve previously downloaded lessons
async function getCachedLessons() {

    try {

        const cache = await caches.open(LESSON_CACHE);

        const response =
            await cache.match(lessonCacheKey());

        if (response) {

            return await response.json();

        }

    } catch (error) {

        console.warn("Unable to load cached lessons.");

    }

    return null;

}

function detectAgeGroup(lesson) {
    if (lesson.ageGroup) return lesson.ageGroup;
    const text = (lesson.id || "") + " " + (lesson.title || "");
    if (text.includes("4-6") || text.includes("4–6")) return "4-6";
    if (text.includes("7-9") || text.includes("7–9")) return "7-9";
    if (text.includes("10-12") || text.includes("10–12")) return "10-12";
    return "";
}
// ==============================
// LOAD LEARNING ACTIVITIES
// ==============================

async function loadTeacherLessons() {

    let response;
    let lessons;

    try {

        response = await fetch(
            `${API_URL}/student/lessons`,
            {
                cache: "no-store"
            }
        );

    } catch (error) {

        // Network unavailable: use downloaded lessons
        lessons = await getCachedLessons();

        if (!lessons) {

            throw new Error(
                "No offline lessons are available."
            );

        }

        console.log("Using offline lessons.");

    }

    if (response) {

        // Do not bypass server authentication
        if (
            response.status === 401 ||
            response.status === 403
        ) {

            redirectToLogin();

            throw new Error("Access denied.");

        }

        if (!response.ok) {

            throw new Error("Unable to load lessons.");

        }

        lessons = await response.json();

        await saveCachedLessons(lessons);

    }

    if (!Array.isArray(lessons)) {

        throw new Error("Invalid lesson data.");

    }

    const now = new Date();

    const today = [
        now.getFullYear(),
        now.getMonth() + 1,
        now.getDate()
    ]
        .map(n => String(n).padStart(2, "0"))
        .join("-");

    return lessons

        .filter(lesson =>
            lesson.date <= today &&
            lesson.questions?.length
        )

        .map(lesson => ({

            ageGroup: detectAgeGroup(lesson),
            id: lesson.id,
            title: lesson.title,
            subject: lesson.subject,

            icon:
                lesson.image &&
                !lesson.image.startsWith("data:")
                    ? lesson.image
                    : "📘",

            picture:
                lesson.image?.startsWith("data:image/")
                    ? lesson.image
                    : "",

            color: lesson.color || "green",

            description:
                lesson.description ||
                `${lesson.subject} lesson from your teacher`,

            questions: lesson.questions.map(q => ({

                id: q.id,

                question:
                    q.text || "Look at the picture.",

                image: q.image || "",

                options:
                    q.answers.map(a => a.text),

                correctAnswer:
                    q.answers.find(a => a.correct)?.text,

                feedback:
                    q.feedback || "Well done!",

                hint:
                    q.hint || "Read the question again slowly."

            }))

        }));

}


async function loadActivities() {

    if (!currentUser) return;

    try {

        activities = await loadTeacherLessons();

        displayActivities();

        updateStars();

    } catch (error) {

        console.error(error);

        activityContainer.innerHTML = `
            <div class="error-message">
                <h3>🌧️ Oops!</h3>
                <p>Learning activities are unavailable.</p>
                <button onclick="loadActivities()">
                    Try Again
                </button>
            </div>
        `;

    }

}


// ==============================
// DISPLAY ACTIVITIES
// ==============================

function createTextElement(tag, text) {

    const element = document.createElement(tag);

    element.textContent = text;

    return element;

}


function displayActivities() {

    activityContainer.innerHTML = "";

    const selectedAge = document.getElementById("ageFilter")?.value || "4-6";
    document.body.classList.toggle("large-text", selectedAge === "4-6");

    const visibleActivities = activities.filter(activity => {
        // Only show activities that have an exact matching ageGroup
        if (selectedAge !== "all") {
            return activity.ageGroup === selectedAge;
        }

        // For "All Ages", only show general activities that have NO ageGroup
        return !activity.ageGroup;
    });

    if (!visibleActivities.length) {

        activityContainer.appendChild(
            createTextElement(
                "p",
                "No learning activities available for this age group yet."
            )
        );

        return;

    }

    visibleActivities.forEach(activity => {

        const card = document.createElement("button");

        const allowedColors = [
            "green", "blue", "purple", "yellow"
        ];

        const color = allowedColors.includes(activity.color)
            ? activity.color
            : "green";

        card.className = `activity-card ${color}`;

        const icon = document.createElement("span");

        icon.className = "activity-icon";

        if (activity.picture) {

            const picture = document.createElement("img");

            picture.src = activity.picture;
            picture.alt = "";
            picture.width = 56;

            icon.appendChild(picture);

        } else {

            icon.textContent = activity.icon;

        }

        const title =
            createTextElement("h3", activity.title);

        const description =
            createTextElement("p", activity.description);

        const playLabel =
            createTextElement("span", "Let's Play! →");

        playLabel.className = "play-label";

        card.append(
            icon,
            title,
            description,
            playLabel
        );

        card.addEventListener("click", () => {

            startActivity(activity.id);

        });

        activityContainer.appendChild(card);

    });

}


// ==============================
// START ACTIVITY
// ==============================

function startActivity(activityID) {

    if (!currentUser) return;

    currentActivity = activities.find(
        activity => activity.id === activityID
    );

    if (!currentActivity) return;

    currentQuestionIndex = 0;

    playStart = Date.now();
    playPoints = 0;
    playAnswers = [];

    completionStarted = false;

    showScreen("gameScreen");

    displayQuestion();

}


// ==============================
// DISPLAY QUESTION
// ==============================

function displayQuestion() {

    const question =
        currentActivity.questions[currentQuestionIndex];

    questionContainer.innerHTML = "";
rewardFeedbackContainer.replaceChildren();

    attemptIndex = 0;

    const progress = createTextElement(
        "p",
        `Question ${currentQuestionIndex + 1} of ${
            currentActivity.questions.length
        }`
    );

    const questionTitle = createTextElement(
        "h2",
        question.question
    );

    const image = document.createElement("div");

    image.className = "question-image";

    if (question.image?.startsWith("data:image/")) {

        const picture = document.createElement("img");

        picture.src = question.image;
        picture.alt = "Question picture";
        picture.style.maxWidth = "240px";

        image.appendChild(picture);

    } else {

        image.textContent = question.image;

    }

    const instruction = createTextElement(
        "p",
        "Choose one answer."
    );

    const optionsContainer =
        document.createElement("div");

    optionsContainer.className = "answer-options";

    question.options.forEach(option => {

        const button =
            createTextElement("button", option);

        button.className = "answer-button";

        button.addEventListener("click", () => {

            checkAnswer(option, button);

        });

        optionsContainer.appendChild(button);

    });

    const feedback = document.createElement("div");

    feedback.id = "feedback";

    feedback.setAttribute("role", "status");
    feedback.setAttribute("aria-live", "polite");

    // Connect feedback controller to the current question
    feedbackController.mountEl = feedback;

    const hintButton =
        createTextElement("button", "💡 Show Hint");

    hintButton.className = "hint-button";

    hintButton.onclick = () => showHint(question.hint);

    const readButton =
        createTextElement("button", "🔊 Read Question");

    readButton.className = "hint-button";

    readButton.onclick = () => {

        readText(question.question);

    };

    const nextButton =
        createTextElement("button", "Continue →");

    nextButton.className = "continue-button";
    nextButton.hidden = true;

    nextButton.onclick = nextQuestion;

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


// ==============================
// CHECK ANSWER AND GIVE REWARDS
// ==============================

function checkAnswer(selectedAnswer, selectedButton) {

    const question =
        currentActivity.questions[currentQuestionIndex];

    const isCorrect =
        selectedAnswer === question.correctAnswer;

    // Record the first attempt for teacher analytics
    if (!playAnswers[currentQuestionIndex]) {

        playAnswers[currentQuestionIndex] = {

            question: question.question,
            correct: isCorrect

        };

    }

    // Feedback and reward integration
    const { result } =
        feedbackController.handleAnswerResult({

            childId: currentUser,

            activityId: currentActivity.id,

            questionId: String(
                question.id ?? currentQuestionIndex
            ),

            isCorrect: isCorrect,

            attemptIndex: attemptIndex,

            praise: question.feedback

        });

    attemptIndex++;

    if (isCorrect) {

        playPoints += result.pointsAwarded || 0;

        selectedButton.classList.add("correct");

        document.querySelectorAll(".answer-button")
            .forEach(button => {

                button.disabled = true;

            });

        document.querySelector(
            ".continue-button"
        ).hidden = false;

    }

    updateStars();

}


// ==============================
// SHOW HINT
// ==============================

function showHint(hint) {

    const feedback =
        document.getElementById("feedback");

    feedback.textContent = `💡 Hint: ${hint}`;

    feedback.className = "hint-feedback";

}


// ==============================
// TEXT TO SPEECH
// ==============================

function readText(text) {

    if (!("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(text);

    speech.rate = 0.85;
    speech.lang = "en-US";

    window.speechSynthesis.speak(speech);

}


// ==============================
// SOUND CONTROL
// ==============================

function soundKey() {

    return `ppdk-sound-${currentUser}`;

}

function loadSoundPreference() {

    try {

        feedbackController.audio.muted =
            localStorage.getItem(soundKey()) === "off";

    } catch (error) {

        feedbackController.audio.muted = false;

    }

    updateSoundButton();

}

function toggleSound() {
    if (!feedbackController) return;

    feedbackController.audio.muted =
        !feedbackController.audio.muted;
    if (feedbackController.audio.muted) {
        window.BackgroundMusic.stop();
    } else if (
        currentActivity &&
        !document.getElementById("gameScreen").hidden
    ) {
        window.BackgroundMusic.start(currentActivity.subject);
    }

    try {

        localStorage.setItem(
            soundKey(),
            feedbackController.audio.muted ? "off" : "on"
        );

    } catch (error) {

        console.warn("Unable to save sound preference.");

    }

    updateSoundButton();

}

function updateSoundButton() {

    const button =
        document.getElementById("soundButton");

    if (!button) return;

    const muted = feedbackController.audio.muted;

    button.textContent =
        muted ? "🔇 Sound Off" : "🔊 Sound On";

    button.setAttribute(
        "aria-pressed",
        String(!muted)
    );

}


// ==============================
// NEXT QUESTION
// ==============================

function nextQuestion() {

    if (completionStarted) return;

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


// ==============================
// ACTIVITY COMPLETION
// ==============================

async function showCompletion() {

    if (completionStarted) return;

    completionStarted = true;

    const ledger = feedbackController.service.ledger
        .getUserLedger(currentUser);

    questionContainer.innerHTML = "";

    const box = document.createElement("div");

    box.className = "completion-box";

    const icon =
        createTextElement("div", "🏆");

    icon.className = "completion-icon";

    const title =
        createTextElement("h2", "Wonderful Work!");

    const message = createTextElement(
        "p",
        `You completed ${currentActivity.title}!`
    );

    const stars = createTextElement(
        "h3",
        `⭐ ${ledger.stars} Stars`
    );

    const savedMessage =
        createTextElement("p", "Saving your progress...");

    savedMessage.setAttribute("role", "status");

    const homeButton =
        createTextElement("button", "Back to Home");

    homeButton.disabled = true;

    homeButton.onclick = () => {

        showScreen("homeScreen");

    };

    box.append(
        icon,
        title,
        message,
        stars,
        savedMessage,
        homeButton
    );

    questionContainer.appendChild(box);

    const saved = await saveResult();

    savedMessage.textContent = saved
        ? "Your progress has been saved."
        : "Unable to save progress on this device.";

    homeButton.disabled = false;

}


// ==============================
// SAVE STUDENT PROGRESS
// ==============================
async function saveResult() {

    const childId = currentUser;

    const activity = currentActivity;

    const answers = [...playAnswers];

    const score = answers.filter(
        answer => answer.correct
    ).length;

    const durationSeconds = Math.round(
        (Date.now() - playStart) / 1000
    );

    // Retrieve rewards already earned by the student
    const ledger = feedbackController.service.ledger
        .getUserLedger(childId);

    const rewardedIds = new Set(
        ledger.rewardedIds || []
    );

    // Identify earned rewards for the current activity
    const earnedIds = new Set(

        activity.questions.map((question, index) =>

            activity.id + "-" +
            String(question.id ?? index)

        ).filter(id => rewardedIds.has(id))

    );

    // Each correct answer awards 10 points
    const totalEarned = earnedIds.size * 10;

    let previousAttempts;

    try {

        previousAttempts = await LocalDb.getAll();

    } catch (error) {

        console.error(
            "Unable to reconcile rewards:",
            error
        );

        return null;

    }

    // Calculate points already saved for this activity
    const alreadyRecorded = previousAttempts

        .filter(record =>

            record.childId === childId &&

            record.activityId === activity.id

        )

        .reduce((sum, record) => {

            const points = Number(record.rewardPoints);

            return sum + (

                Number.isFinite(points) && points >= 0

                    ? points

                    : 0

            );

        }, 0);

    // Prevent missing points and duplicate rewards
    const rewardPoints = Math.max(

        0,

        totalEarned - alreadyRecorded

    );

    // Save progress
    return ProgressTracker.recordResult({

        childId,

        activityId: activity.id,

        title: activity.title,

        subject: activity.subject,

        score,

        mistakes: answers.length - score,

        answers,

        durationSeconds,

        rewardPoints

    });

}


// ==============================
// KEEP PREVIOUSLY EARNED REWARDS
// ==============================

function migratePreviousRewards() {

    try {

        const previous = JSON.parse(
            localStorage.getItem(
                `sunnyTrailProgress_${currentUser}`
            ) || "{}"
        );

        const ledger = feedbackController.service.ledger;

        for (const rewardId of previous.completedQuestions || []) {

            ledger.recordReward({

                childId: currentUser,
                activityId: "previous-activity",
                rewardId: rewardId,
                deltaPoints: 10,
                stars: 1

            });

        }

        const userLedger = ledger.getUserLedger(currentUser);

        const milestones = MilestoneGenerator.evaluateMilestones(

            userLedger.points,

            userLedger.milestones.map(m => m.id)

        );

        ledger.unlockMilestones(
            currentUser,
            milestones
        );

    } catch (error) {

        console.warn("Unable to migrate previous rewards.");

    }

}


// ==============================
// UPDATE REWARDS SCREEN
// ==============================

function updateStars() {

    if (!feedbackController) return;

    const ledger = feedbackController.service.ledger
        .getUserLedger(currentUser);

    document.getElementById("starCount")
        .textContent = ledger.stars;

    document.getElementById("rewardStars")
        .textContent = ledger.stars;

    document.getElementById("rewardPoints")
        .textContent = ledger.points;

    const milestoneList =
        document.getElementById("rewardMilestones");

    milestoneList.innerHTML = "";

    ledger.milestones.forEach(milestone => {

        const item = createTextElement(
            "li",
            `🏆 ${milestone.label}`
        );

        milestoneList.appendChild(item);

    });

}


// ==============================
// SCREEN NAVIGATION
// ==============================

function showScreen(screenID) {

    if (!currentUser) return;

    const target = document.getElementById(screenID);

    if (!target) return;

    document.querySelectorAll(".screen")
        .forEach(screen => {

            screen.hidden = true;

        });

    target.hidden = false;
    if (
        screenID === "gameScreen" &&
        currentActivity &&
        feedbackController &&
        !feedbackController.audio.muted
    ) {
        window.BackgroundMusic.start(currentActivity.subject);
    } else {
        window.BackgroundMusic.stop();
    }
        window.history.replaceState(
    null,
    "",
    window.location.pathname +
    window.location.search +
    (screenID === "rewardsScreen" ? "#rewards" : "")
);
    if (screenID === "rewardsScreen") {

        updateStars();

    }

    window.scrollTo(0, 0);

}


// ==============================
// GAME INITIALIZATION
// ==============================

document.addEventListener("DOMContentLoaded", async () => {

    // Verify role before loading the game
    if (!(await requireRole("Student"))) {

        return;

    }

    currentUser = sessionStorage.getItem("currentUser");

    if (!currentUser) {

        redirectToLogin();

        return;

    }

    // Connect Feedback & Reward module
    feedbackController = new FeedbackRewardController();

    migratePreviousRewards();

    loadSoundPreference();

    // Preload audio assets
    feedbackController.preloadAssets([

        {
            key: "success",
            url: "../feedback_reward/assets/success.wav"
        },

        {
            key: "nudge",
            url: "../feedback_reward/assets/nudge.wav"
        }

    ]).catch(error => console.warn(error));

    document.body.hidden = false;

    updateStars();

    // Open the correct screen
    if (window.location.hash === "#rewards") {

        showScreen("rewardsScreen");

    } else {

        showScreen("homeScreen");

    }

    await loadActivities();

    ProgressTracker.syncToCloud();

});

// When connectivity returns, verify the account again
window.addEventListener("online", async () => {

    if (!currentUser) return;

    if (!(await requireRole("Student"))) {

        return;

    }

    if (
        sessionStorage.getItem("currentUser") !== currentUser
    ) {

        window.location.reload();

    }

});