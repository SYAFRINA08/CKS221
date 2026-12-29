const STORAGE_KEY = "ppdk_reward_ledger_v1";

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { users: {} };
    return JSON.parse(raw);
  } catch {
    return { users: {} };
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Keep in-memory fallback if storage is unavailable
  }
}

window.RewardLedger = class RewardLedger {
  constructor() {
    this.state = loadState();
  }

  getUserLedger(childId = "guest") {
    if (!this.state.users[childId]) {
      this.state.users[childId] = {
        points: 0,
        stars: 0,
        milestones: [],
        history: [],
        rewardedIds: []
      };
    }

    const ledger = this.state.users[childId];

    // Support existing saved ledgers
    if (!ledger.rewardedIds) {
      ledger.rewardedIds = [];
    }

    return ledger;
  }

  hasReward(childId = "guest", rewardId) {
    if (!rewardId) return false;

    const ledger = this.getUserLedger(childId);
    return ledger.rewardedIds.includes(rewardId);
  }

  recordReward({
    childId = "guest",
    activityId = "activity",
    rewardId,
    deltaPoints = 10,
    stars = 1
  }) {
    const ledger = this.getUserLedger(childId);

    if (!rewardId) {
      throw new Error("A unique rewardId is required.");
    }

    if (ledger.rewardedIds.includes(rewardId)) {
      return { ledger, awarded: false };
    }

    ledger.points += deltaPoints;
    ledger.stars += stars;
    ledger.rewardedIds.push(rewardId);

    ledger.history.unshift({
      timestamp: new Date().toISOString(),
      activityId,
      rewardId,
      deltaPoints,
      stars
    });

    ledger.history = ledger.history.slice(0, 50);

    saveState(this.state);

    return { ledger, awarded: true };
  }

  unlockMilestones(childId = "guest", newMilestones = []) {
    const ledger = this.getUserLedger(childId);

    for (const m of newMilestones) {
      if (!ledger.milestones.some((x) => x.id === m.id)) {
        ledger.milestones.push({
          ...m,
          unlockedAt: new Date().toISOString()
        });
      }
    }

    saveState(this.state);
    return ledger.milestones;
  }
};