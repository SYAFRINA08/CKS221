// backend route for receiving synced progress
const express = require("express");
const fs = require("fs");
const path = require("path");

const router = express.Router();
const DATA_FILE = path.join(__dirname, "progress_data.json");

router.post("/sync", (req, res) => {
  const { records } = req.body;
  if (!Array.isArray(records)) {
    return res.status(400).json({ error: "records array required" });
  }

  let existing = [];
  if (fs.existsSync(DATA_FILE)) {
    existing = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
  }

  // skip records that were already saved
  const existingIds = new Set(existing.map((r) => r.attemptId));
  let addedCount = 0;

  for (const rec of records) {
    if (!existingIds.has(rec.attemptId)) {
      existing.push({ ...rec, syncStatus: "synced", syncedAt: new Date().toISOString() });
      addedCount++;
    }
  }

  fs.writeFileSync(DATA_FILE, JSON.stringify(existing, null, 2));
  console.log(`[ProgressTrackerService] synced ${addedCount} new records`);
  res.json({ success: true, synced: addedCount, total: existing.length });
});

// teacher dashboard can fetch all synced progress here
router.get("/all", (req, res) => {
  if (!fs.existsSync(DATA_FILE)) return res.json([]);
  const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
  res.json(data);
});

module.exports = router;
