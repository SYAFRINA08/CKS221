// backend route for receiving synced progress
const express = require("express");
const fs = require("fs");
const dataPath = require("../data_path");
const users = require("../user_access_service/users");

const router = express.Router();
const DATA_FILE = dataPath("progress_data.json");

const studentIds = new Set(users.filter((u) => u.role === "Student").map((u) => u.userName));
const isCount = (n) => Number.isFinite(n) && n >= 0;

// a student may only send their own results; a teacher's device may send
// the results that are still waiting on it for any student
function isAllowed(rec, user) {
  return !!rec &&
    typeof rec.attemptId === "string" && rec.attemptId !== "" &&
    studentIds.has(rec.childId) &&
    (user.role === "Teacher" || rec.childId === user.userName) &&
    isCount(rec.score) && isCount(rec.mistakes) && isCount(rec.timestamp);
}

router.post("/sync", (req, res) => {
  const { records } = req.body || {};
  if (!Array.isArray(records)) {
    return res.status(400).json({ error: "records array required" });
  }

  let existing = [];
  if (fs.existsSync(DATA_FILE)) {
    existing = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
  }

  // skip records that were already saved
  const existingIds = new Set(existing.map((r) => r.attemptId));
  const accepted = []; // the device marks only these as synced
  let addedCount = 0;

  for (const rec of records) {
    if (!isAllowed(rec, req.session.user)) continue;
    accepted.push(rec.attemptId);
    if (existingIds.has(rec.attemptId)) continue;
    existingIds.add(rec.attemptId);
    existing.push({ ...rec, syncStatus: "synced", syncedAt: new Date().toISOString() });
    addedCount++;
  }

  if (addedCount) dataPath.saveJson(DATA_FILE, existing);
  console.log(`[ProgressTrackerService] synced ${addedCount} new records`);
  res.json({ success: true, synced: addedCount, accepted, total: existing.length });
});

// teacher dashboard can fetch all synced progress here
router.get("/all", (req, res) => {
  if (!fs.existsSync(DATA_FILE)) return res.json([]);
  const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
  res.json(data);
});

module.exports = router;
