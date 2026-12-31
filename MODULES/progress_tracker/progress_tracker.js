const ProgressTracker = (() => {
  const API_URL = "/api/progress/sync";

  let syncing = false; // prevent overlapping sync calls

  // send state to ui (badge listens to this)
  function notify(state) {
    window.dispatchEvent(new CustomEvent("tracker-status", { detail: state }));
  }

  // unique id for each attempt
  function makeId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "a-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  // save record into indexeddb
  function saveLocally(record) {
    return LocalDb.addAttempt(record);
  }

  // called by game engine when activity ends
  async function recordResult({ childId, activityId, score, mistakes, completionStatus, ...details }) {
    const record = {
      ...details, // title, answers, time taken and points for the dashboard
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
      // dont crash game if local save fails
      console.error("[ProgressTracker] local save failed:", err);
      return null;
    }

    notify("pending");
    syncToCloud(); // try sync now if online
    return record;
  }

  // On a shared tablet, results of another student stay saved here until
  // that student or a teacher logs in. The server applies the same rule.
  function mayBeSent(record) {
    return sessionStorage.getItem("currentRole") === "Teacher" ||
      record.childId === sessionStorage.getItem("currentUser");
  }

  // send pending records to server
  async function syncToCloud() {
    if (syncing) return { status: "busy" };

    if (!navigator.onLine) {
      notify("offline");
      return { status: "offline" };
    }

    syncing = true;
    try {
      const pending = (await LocalDb.getPending()).filter(mayBeSent);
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
      // network dropped or server down, keep records pending
      console.warn("[ProgressTracker] sync failed, will retry:", err.message);
      notify("pending");
      return { status: "failed" };
    } finally {
      syncing = false;
    }
  }

  // sync automatically when connection returns
  window.addEventListener("online", () => syncToCloud());
  window.addEventListener("offline", () => notify("offline"));

  return { recordResult, saveLocally, syncToCloud };
})();
