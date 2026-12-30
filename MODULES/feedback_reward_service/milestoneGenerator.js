
const GENTLE_NUDGES = [
  "Look closely and choose another answer.",
  "Take your time. There is no rush.",
  "You can use the hint if you need help.",
  "Let's look at the question again.",
  "Ready? Choose another answer.",
  "It's okay to make mistakes."
];

let lastNudgeIndex = -1;

const MILESTONES = [
  {
    points: 10,
    id: "first_spark",
    label: "First Spark",
    icon: "🌟",
    description: "Your adventure begins!"
  },
  {
    points: 20,
    id: "little_learner",
    label: "Little Learner",
    icon: "🌱",
    description: "Look at you growing!"
  },
  {
    points: 30,
    id: "steady_explorer",
    label: "Steady Explorer",
    icon: "🧭",
    description: "Keep exploring new things!"
  },
  {
    points: 60,
    id: "shining_star",
    label: "Shining Star",
    icon: "⭐",
    description: "You're shining brighter!"
  },
  {
    points: 100,
    id: "adventure_hero",
    label: "Adventure Hero",
    icon: "🏅",
    description: "Look how far you've come!"
  },
  {
    points: 150,
    id: "learning_champion",
    label: "Learning Champion",
    icon: "🏆",
    description: "Celebrate your amazing journey!"
  }
];

window.MilestoneGenerator = {
  getGentleNudge() {
    let nextIndex;

    do {
      nextIndex = Math.floor(
        Math.random() * GENTLE_NUDGES.length
      );
    } while (nextIndex === lastNudgeIndex);

    lastNudgeIndex = nextIndex;

    return GENTLE_NUDGES[nextIndex];
  },

  getMilestones() {
    return MILESTONES.map(m => ({ ...m }));
  },

  evaluateMilestones(totalPoints, unlockedIds = []) {
    const unlocked = new Set(unlockedIds);

    return MILESTONES.filter(
      m => totalPoints >= m.points && !unlocked.has(m.id)
    );
  }
};
