window.FeedbackRewardService = class FeedbackRewardService {
  constructor(options = {}) {
    this.ledger = options.ledger || new window.RewardLedger();
    this.milestones = options.milestones || window.MilestoneGenerator;
    this.onSyncProgress = options.onSyncProgress || null;
  }

  processAttempt({
    childId = "guest",
    activityId = "activity",
    questionId,
    isCorrect,
    attemptIndex = 0,
    pointsPerWin = 10
  }) {
    if (!isCorrect) {
      return {
        status: "gentle_nudge",
        message: this.milestones.getGentleNudge(attemptIndex),
        pointsAwarded: 0,
        newMilestones: []
      };
    }

    if (!questionId) {
      throw new Error("A questionId is required for reward tracking.");
    }

    const rewardId = `${activityId}-${questionId}`;

    const updated = this.ledger.recordReward({
      childId,
      activityId,
      rewardId,
      deltaPoints: pointsPerWin,
      stars: 1
    });

    if (!updated.awarded) {
      return {
        status: "already_rewarded",
        message: "You've already earned a reward for this question!",
        pointsAwarded: 0,
        totalPoints: updated.ledger.points,
        totalStars: updated.ledger.stars,
        newMilestones: []
      };
    }

    const unlockedIds = updated.ledger.milestones.map((m) => m.id);

    const newlyEarned = this.milestones.evaluateMilestones(
      updated.ledger.points,
      unlockedIds
    );

    const milestones = this.ledger.unlockMilestones(
      childId,
      newlyEarned
    );

    if (typeof this.onSyncProgress === "function") {
      this.onSyncProgress({
        childId,
        activityId,
        points: updated.ledger.points,
        stars: updated.ledger.stars,
        newMilestones: newlyEarned
      });
    }

    return {
      status: "reward",
      message: "Great job!",
      pointsAwarded: pointsPerWin,
      totalPoints: updated.ledger.points,
      totalStars: updated.ledger.stars,
      newMilestones: newlyEarned,
      milestones
    };
  }
};