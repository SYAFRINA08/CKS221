// Server routes used by the Teacher Dashboard.
const express = require("express");
const fs = require("fs");
const dataPath = require("../data_path");
const users = require("../user_access_service/users");

const router = express.Router();
const lessonsFile = () => dataPath("lessons.json");
const progressFile = () => dataPath("progress_data.json");
const readJson = file => JSON.parse(fs.readFileSync(file, "utf-8"));

router.get("/students", (req, res) =>
  res.json(users.filter(u => u.role === "Student")
    .map(u => ({ id: u.userName, name: u.displayName, avatar: "🧒" }))));

// 404 means "nothing saved yet", which is different from an empty list
router.get("/lessons", (req, res) => {
  if (!fs.existsSync(lessonsFile())) return res.status(404).json([]);
  res.json(readJson(lessonsFile()));
});

router.put("/lessons", (req, res) => {
  if (!Array.isArray(req.body)) return res.status(400).json({ error: "lesson array required" });
  fs.writeFileSync(lessonsFile(), JSON.stringify(req.body, null, 2));
  res.json({ success: true });
});

const allProgress = () => fs.existsSync(progressFile()) ? readJson(progressFile()) : [];
router.get("/progress/all", (req, res) => res.json(allProgress()));
router.get("/students/:id/progress", (req, res) =>
  res.json(allProgress().filter(a => a.childId === req.params.id)));

module.exports = router;
