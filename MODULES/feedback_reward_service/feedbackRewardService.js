window.FeedbackRewardService = class FeedbackRewardService {
  constructor(options = {}) {
    this.ledger = options.ledger || new window.RewardLedger();
    this.milestones = options.milestones || window.MilestoneGenerator;
    this.onSyncProgress = options.onSyncProgress || null;
  }

  processAttempt({ childId = "guest", activityId = "activity", isCorrect, attemptIndex = 0, pointsPerWin = 10 }) {
    if (!isCorrect) {
      return {
        status: "gentle_nudge",
        message: this.milestones.getGentleNudge(attemptIndex),
        pointsAwarded: 0,
        newMilestones: []
      };
    }

    const updated = this.ledger.recordReward({
      childId,
      activityId,
      deltaPoints: pointsPerWin,
      stars: 1
    });

    const unlockedIds = updated.milestones.map((m) => m.id);
    const newlyEarned = this.milestones.evaluateMilestones(updated.points, unlockedIds);
    const milestones = this.ledger.unlockMilestones(childId, newlyEarned);

    if (typeof this.onSyncProgress === "function") {
      this.onSyncProgress({
        childId,
        activityId,
        points: updated.points,
        stars: updated.stars,
        newMilestones: newlyEarned
      });
    }

    return {
      status: "reward",
      message: "Great job!",
      pointsAwarded: pointsPerWin,
      totalPoints: updated.points,
      totalStars: updated.stars,
      newMilestones: newlyEarned,
      milestones
    };
  }
};