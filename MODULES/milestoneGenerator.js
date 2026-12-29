const GENTLE_NUDGES = [
  "Good try! Let's look closely and tap again.",
  "Almost there - you can pick another card.",
  "Nice effort! Take your time."
];

const MILESTONES = [
  { points: 10, id: "first_spark", label: "First Spark" },
  { points: 30, id: "steady_explorer", label: "Steady Explorer" },
  { points: 60, id: "shining_star", label: "Shining Star" }
];

window.MilestoneGenerator = {
  getGentleNudge(attemptIndex = 0) {
    return GENTLE_NUDGES[attemptIndex % GENTLE_NUDGES.length];
  },
  evaluateMilestones(totalPoints, unlockedIds = []) {
    const unlocked = new Set(unlockedIds);
    return MILESTONES.filter((m) => totalPoints >= m.points && !unlocked.has(m.id));
  }
};