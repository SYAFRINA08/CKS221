window.FeedbackRewardController = class FeedbackRewardController {
  constructor(options = {}) {
    this.mountEl = options.mountEl || null;
    this.audio = new window.AudioFeedbackPlayer();
    this.latency = new window.LatencyMonitor();
    this.service = new window.FeedbackRewardService({
      onSyncProgress: options.onSyncProgress || null
    });
  }

  async preloadAssets(audioEntries = []) {
    await this.audio.preload(audioEntries);
  }

  handleAnswerResult({ childId = "guest", activityId = "activity", isCorrect, attemptIndex = 0 }) {
    const finishMeasure = this.latency.start(isCorrect ? "correct_feedback" : "nudge_feedback");

    const result = this.service.processAttempt({
      childId,
      activityId,
      isCorrect,
      attemptIndex
    });

    this.audio.play(isCorrect ? "success" : "nudge");
    this.renderBanner(result);

    const metric = finishMeasure();
    return { result, metric };
  }

  renderBanner(result) {
    if (!this.mountEl) return;
    const isReward = result.status === "reward";
    this.mountEl.innerHTML = `
      <div role="status" aria-live="polite" style="
        padding: 16px 20px;
        border-radius: 14px;
        font-size: 1.25rem;
        background: ${isReward ? "#e8f5e9" : "#fff8e1"};
        border: 2px solid ${isReward ? "#2e7d32" : "#ed6c02"};
      ">
        <strong>${result.message}</strong>
        ${isReward ? `<div>+${result.pointsAwarded} pts (Total: ${result.totalPoints})</div>` : ""}
      </div>
    `;
  }

  getLatencyReport() {
    return this.latency.summary();
  }
};