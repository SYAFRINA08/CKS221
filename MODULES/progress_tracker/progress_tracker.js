// progress_tracker/progress_tracker.js
// Main file of the Progress Tracker module.
// Needs localDb.js to be loaded BEFORE this file.

const ProgressTracker = (() => {
  // Change this to match your team's server address and port
  const API_URL = "http://localhost:3001/api/progress/sync";

  let syncing = false; // stops two syncs running at the same time

  // Tell other parts of the app what is happening (the status badge listens to this)
  // state: "offline" | "syncing" | "synced" | "pending"
  function notify(state) {
    window.dispatchEvent(new CustomEvent("tracker-status", { detail: state }));
  }

  // Make a unique ID for each attempt (used to avoid duplicates)
  function makeId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "a-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  // Save one record on the tablet (IndexedDB)
  function saveLocally(record) {
    return LocalDb.addAttempt(record);
  }

  // Called by the game engine when an activity finishes
  async function recordResult({ childId, activityId, score, mistakes, completionStatus }) {
    const record = {
      attemptId: makeId(),
      childId: childId,
      activityId: activityId,
      score: score,
      mistakes: mistakes || 0,
      completionStatus: completionStatus || "completed",
      timestamp: Date.now(),
      syncStatus: "pending",
    };

    try {
      const start = performance.now();
      await saveLocally(record);
      const ms = performance.now() - start;
      console.log("[ProgressTracker] saved locally in " + ms.toFixed(1) + " ms");
    } catch (err) {
      // Never crash the game because saving failed
      console.error("[ProgressTracker] could not save locally:", err);
      return null;
    }

    notify("pending");
    syncToCloud(); // try to send now; if offline it just stays pending
    return record;
  }

  // Send all pending records to the server in one batch
  async function syncToCloud() {
    if (syncing) return { status: "busy" };

    if (!navigator.onLine) {
      notify("offline");
      return { status: "offline" };
    }

    syncing = true;
    try {
      const pending = await LocalDb.getPending();
      if (pending.length === 0) {
        notify("synced");
        return { status: "nothing-to-sync" };
      }

      notify("syncing");
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records: pending }),
      });
      if (!response.ok) throw new Error("Server replied " + response.status);

      await LocalDb.markSynced(pending.map((r) => r.attemptId));
      notify("synced");
      return { status: "synced", count: pending.length };
    } catch (err) {
      // Server down or Wi-Fi dropped mid-way: records stay pending, nothing is lost
      console.warn("[ProgressTracker] sync failed, will retry later:", err.message);
      notify("pending");
      return { status: "failed" };
    } finally {
      syncing = false;
    }
  }

  // When the internet comes back, sync automatically
  window.addEventListener("online", () => syncToCloud());
  window.addEventListener("offline", () => notify("offline"));

  return { recordResult, saveLocally, syncToCloud };
})();
