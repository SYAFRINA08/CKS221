let activities = [];
let currentIndex = 0;
let score = 0;
let totalMistakes = 0;
const currentChildId = "child_001";
const currentActivityId = "quiz_activity_01";

const questionCounter = document.getElementById("question-counter");
const scoreDisplay = document.getElementById("score-display");
const progressBar = document.getElementById("progress-bar");
const quizScreen = document.getElementById("quiz-screen");
const resultScreen = document.getElementById("result-screen");
const categoryBadge = document.getElementById("category-badge");
const questionText = document.getElementById("question-text");
const optionsContainer = document.getElementById("options-container");
const feedbackText = document.getElementById("feedback-text");
const nextBtn = document.getElementById("next-btn");
const restartBtn = document.getElementById("restart-btn");
const finalScore = document.getElementById("final-score");
const resultMessage = document.getElementById("result-message");

async function loadActivities() {
  try {
    const response = await fetch("../game_engine_service/contentConfig.json");
    if (!response.ok) throw new Error("Could not load contentConfig.json");
    const config = await response.json();
    activities = config.activities;
    startGame();
  } catch (error) {
    questionText.textContent =
      "Failed to load activities. Open this page using VS Code Live Server.";
    console.error(error);
  }
}

function startGame() {
  currentIndex = 0;
  score = 0;
  totalMistakes = 0;
  quizScreen.classList.remove("hidden");
  resultScreen.classList.add("hidden");
  updateStats();
  showQuestion();
}

function updateStats() {
  questionCounter.textContent = `Question ${Math.min(
    currentIndex + 1,
    activities.length
  )} / ${activities.length}`;
  scoreDisplay.textContent = `Score: ${score}`;
  const progress =
    activities.length > 0 ? (currentIndex / activities.length) * 100 : 0;
  progressBar.style.width = `${progress}%`;
}

function showQuestion() {
  feedbackText.textContent = "";
  nextBtn.classList.add("hidden");
  optionsContainer.innerHTML = "";

  const current = activities[currentIndex];
  categoryBadge.textContent = `${current.category} • ${current.points} pts`;
  questionText.textContent = current.question;

  current.options.forEach((option, index) => {
    const btn = document.createElement("button");
    btn.classList.add("option-btn");
    btn.textContent = option;
    btn.addEventListener("click", () => selectAnswer(index, btn));
    optionsContainer.appendChild(btn);
  });
}

function selectAnswer(selectedIndex, selectedBtn) {
  const current = activities[currentIndex];
  const allButtons = optionsContainer.querySelectorAll(".option-btn");
  allButtons.forEach((btn) => (btn.disabled = true));

  if (selectedIndex === current.answerIndex) {
    selectedBtn.classList.add("correct");
    score += current.points;
    feedbackText.textContent = `Correct! +${current.points} points`;
    feedbackText.style.color = "#16a34a";
  } else {
    selectedBtn.classList.add("wrong");
    allButtons[current.answerIndex].classList.add("correct");
    feedbackText.textContent = "Not quite! Check the highlighted answer.";
    feedbackText.style.color = "#dc2626";
    totalMistakes++; 
  }

  scoreDisplay.textContent = `Score: ${score}`;
  nextBtn.classList.remove("hidden");
}

nextBtn.addEventListener("click", () => {
  currentIndex++;
  if (currentIndex < activities.length) {
    updateStats();
    showQuestion();
  } else {
    showResults();
  }
});

function showResults() {
  progressBar.style.width = "100%";
  quizScreen.classList.add("hidden");
  resultScreen.classList.remove("hidden");

  const maxScore = activities.reduce((sum, item) => sum + item.points, 0);
  finalScore.textContent = `${score} / ${maxScore}`;

  const percentage = (score / maxScore) * 100;
  if (percentage === 100) {
    resultMessage.textContent = "Perfect score! Great job!";
  } else if (percentage >= 50) {
    resultMessage.textContent = "Well done! Try again to hit 100%.";
  } else {
    resultMessage.textContent = "Good effort! Give it another try.";
  }

  if (typeof ProgressTracker !== "undefined") {
  ProgressTracker.recordResult({
    childId: currentChildId,
    activityId: currentActivityId,
    score: score,
    mistakes: totalMistakes,
    completionStatus: "completed"
  });
}
}

restartBtn.addEventListener("click", startGame);

loadActivities();
