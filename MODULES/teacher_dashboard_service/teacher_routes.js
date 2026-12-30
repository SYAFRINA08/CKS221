// Server routes used by the Teacher Dashboard.
const express = require("express");
const fs = require("fs");
const path = require("path");
const dataPath = require("../data_path");
const users = require("../user_access_service/users");

const router = express.Router();
const lessonsFile = () => dataPath("lessons.json");
const progressFile = () => dataPath("progress_data.json");
const readJson = file => JSON.parse(fs.readFileSync(file, "utf-8"));

// Write to a temporary file first, so a crash cannot leave a half-written file
function saveJson(file, value) {
  fs.writeFileSync(file + ".tmp", JSON.stringify(value, null, 2));
  fs.renameSync(file + ".tmp", file);
}

router.get("/students", (req, res) =>
  res.json(users.filter(u => u.role === "Student")
    .map(u => ({ id: u.userName, name: u.displayName, avatar: "🧒" }))));

// Each built-in game is copied into the lesson list once, so the teacher can edit
// or delete it. Games added to activities.json later are picked up the same way.
const activitiesFile = path.join(__dirname, "../game_engine/activities.json");
const importedMarker = () => dataPath("games_imported.txt");

function gameToLesson(game) {
  const now = new Date();
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map(n => String(n).padStart(2, "0")).join("-");
  return {
    id: game.id, title: game.title, subject: game.category, description: game.description,
    image: game.icon, color: game.color, date, time: "09:00", assigned: ["all"],
    questions: game.questions.map(q => ({
      id: q.id, text: q.question, image: q.image || "", hint: q.hint, feedback: q.feedback,
      answers: q.options.map(o => ({ text: o, correct: o === q.correctAnswer }))
    }))
  };
}

// ids already copied, so a deleted game does not come back
function importedIds() {
  if (!fs.existsSync(importedMarker())) return [];
  try {
    return JSON.parse(fs.readFileSync(importedMarker(), "utf-8"));
  } catch (e) { // marker written by the previous version
    return ["number-forest", "word-valley", "puzzle-lake", "colour-garden"];
  }
}

function loadLessons() {
  const saved = fs.existsSync(lessonsFile()) ? readJson(lessonsFile()) : [];
  const done = importedIds();
  const fresh = readJson(activitiesFile).activities.filter(g => !done.includes(g.id));
  if (!fresh.length) return saved;

  const lessons = saved.concat(
    fresh.filter(g => !saved.some(l => l.id === g.id)).map(gameToLesson));
  saveJson(lessonsFile(), lessons);
  fs.writeFileSync(importedMarker(), JSON.stringify(done.concat(fresh.map(g => g.id))));
  return lessons;
}

router.get("/lessons", (req, res) => res.json(loadLessons()));

// one broken lesson would stop the list from opening, so check before saving
const isLesson = l => !!l && ["id", "title", "subject", "date", "time"].every(k => typeof l[k] === "string") &&
  Array.isArray(l.assigned) && Array.isArray(l.questions) &&
  l.questions.every(q => Array.isArray(q?.answers));

router.put("/lessons", (req, res) => {
  if (!Array.isArray(req.body) || !req.body.every(isLesson)) {
    return res.status(400).json({ error: "list of complete lessons required" });
  }
  saveJson(lessonsFile(), req.body);
  res.json({ success: true });
});

const allProgress = () => fs.existsSync(progressFile()) ? readJson(progressFile()) : [];
router.get("/progress/all", (req, res) => res.json(allProgress()));
router.get("/students/:id/progress", (req, res) =>
  res.json(allProgress().filter(a => a.childId === req.params.id)));

// lessons a student may see: assigned to everyone or to that student
router.lessonsFor = userName =>
  loadLessons()
    .filter(l => l.assigned?.includes("all") || l.assigned?.includes(userName));

module.exports = router;
