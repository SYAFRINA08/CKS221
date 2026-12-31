// status badge at bottom right to show sync state
window.addEventListener("tracker-status", (e) => {
  let badge = document.getElementById("tracker-badge");
  if (!badge) {
    badge = document.createElement("div");
    badge.id = "tracker-badge";
    badge.style.cssText =
      "position:fixed;bottom:12px;right:12px;padding:6px 12px;border-radius:8px;color:white;font-family:sans-serif;font-size:13px;z-index:9999;";
    document.body.appendChild(badge);
  }

  const state = e.detail;
  badge.hidden = false;
  clearTimeout(badge.hideTimer);
  if (state === "offline") {
    badge.textContent = "Status: Offline Mode – Saving Locally";
    badge.style.background = "#455a64";
  } else if (state === "pending") {
    badge.textContent = "Status: Saved Locally – Pending Sync";
    badge.style.background = "#f57f17";
  } else if (state === "syncing") {
    badge.textContent = "Status: Syncing to Cloud...";
    badge.style.background = "#1565c0";
  } else {
    badge.textContent = "Status: Synced to Cloud";
    badge.style.background = "#2e7d32";
    // all is well, so do not cover the activities
    badge.hideTimer = setTimeout(() => { badge.hidden = true; }, 4000);
  }
});
