const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const configPath = path.join(__dirname, "contentConfig.json");

function loadContentConfig() {
  const rawData = fs.readFileSync(configPath, "utf-8");
  return JSON.parse(rawData);
}

// Health check route
app.get("/", (req, res) => {
  const config = loadContentConfig();
  res.json({
    status: "ok",
    service: config.serviceName,
    version: config.version,
  });
});

// Get all game activities
app.get("/api/activities", (req, res) => {
  try {
    const config = loadContentConfig();
    res.json(config.activities);
  } catch (error) {
    console.error("Error reading contentConfig.json:", error);
    res.status(500).json({ error: "Failed to load game activities." });
  }
});

// Optional: Check an answer via the backend
app.post("/api/activities/:id/check", (req, res) => {
  try {
    const activityId = Number(req.params.id);
    const { selectedIndex } = req.body;
    const config = loadContentConfig();
    const activity = config.activities.find((item) => item.id === activityId);

    if (!activity) {
      return res.status(404).json({ error: "Activity not found." });
    }

    const isCorrect = selectedIndex === activity.answerIndex;
    res.json({
      id: activity.id,
      isCorrect,
      correctIndex: activity.answerIndex,
      pointsEarned: isCorrect ? activity.points : 0,
    });
  } catch (error) {
    console.error("Error checking answer:", error);
    res.status(500).json({ error: "Failed to check answer." });
  }
});

const progressRoutes = require("../progress_tracker_service/progress_tracker_service");
app.use("/api/progress", progressRoutes);

app.listen(PORT, () => {
  console.log(`game_engine_service running at http://localhost:${PORT}`);
});
