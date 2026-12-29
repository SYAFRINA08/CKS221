
window.FeedbackRewardController = class FeedbackRewardController {
  constructor(options = {}) {
    this.mountEl = options.mountEl || null;
    this.audio = new window.AudioFeedbackPlayer();
    this.latency = new window.LatencyMonitor();

    this.service = new window.FeedbackRewardService({
      onSyncProgress: options.onSyncProgress || null
    });

    this.injectStyles();
  }

  injectStyles() {
    if (document.getElementById("feedback-reward-styles")) return;

    const style = document.createElement("style");
    style.id = "feedback-reward-styles";

    style.textContent = `
      .feedback-banner {
        position: relative;
        padding: 22px;
        margin: 15px 0;
        border-radius: 18px;
        text-align: center;
        overflow: hidden;
        animation: feedbackPop 0.3s ease-out;
        font-family: inherit;
      }

      .feedback-success {
        background: #fff8dc;
        border: 2px solid #f4c542;
        color: #73540a;
      }

      .feedback-nudge {
        background: #eaf7ee;
        border: 2px solid #91c9a0;
        color: #28633c;
      }

      .feedback-icon {
        font-size: 42px;
        display: block;
        margin-bottom: 8px;
      }

      .feedback-title {
        font-size: 23px;
        font-weight: bold;
        margin-bottom: 8px;
      }

      .feedback-message {
        font-size: 16px;
      }

      .feedback-points {
        margin-top: 10px;
        font-weight: bold;
      }

      .star-overlay {
        position: absolute;
        inset: 0;
        pointer-events: none;
      }

      .animated-star {
        position: absolute;
        font-size: 25px;
        animation: starFloat 1s ease-out forwards;
      }

      .milestone-message {
        margin-top: 12px;
        padding: 10px;
        border-radius: 10px;
        background: #fff0b8;
        color: #795500;
        font-weight: bold;
      }

      @keyframes feedbackPop {
        from {
          opacity: 0;
          transform: scale(0.85);
        }
        to {
          opacity: 1;
          transform: scale(1);
        }
      }

      @keyframes starFloat {
        0% {
          opacity: 0;
          transform: translateY(20px) scale(0.5) rotate(0deg);
        }
        30% {
          opacity: 1;
        }
        100% {
          opacity: 0;
          transform: translateY(-75px) scale(1.4) rotate(30deg);
        }
      }
    `;

    document.head.appendChild(style);
  }

  async preloadAssets(audioEntries = []) {
    await this.audio.preload(audioEntries);
  }

  handleAnswerResult({
    childId = "guest",
    activityId = "activity",
    isCorrect,
    attemptIndex = 0
  }) {
    const finishMeasure = this.latency.start(
      isCorrect ? "correct_feedback" : "nudge_feedback"
    );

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

    const banner = document.createElement("div");
    banner.className = `feedback-banner ${
      isReward ? "feedback-success" : "feedback-nudge"
    }`;

    banner.setAttribute("role", "status");
    banner.setAttribute("aria-live", "polite");

    const icon = document.createElement("span");
    icon.className = "feedback-icon";
    icon.textContent = isReward ? "🌟" : "💚";

    const title = document.createElement("div");
    title.className = "feedback-title";
    title.textContent = isReward ? "Wonderful Job!" : "Keep Trying!";

    const message = document.createElement("div");
    message.className = "feedback-message";
    message.textContent = result.message;

    banner.append(icon, title, message);

    if (isReward) {
      const points = document.createElement("div");
      points.className = "feedback-points";
      points.textContent =
        `+${result.pointsAwarded} points | ⭐ ${result.totalStars} stars`;

      banner.appendChild(points);

      // Star animation
      const overlay = document.createElement("div");
      overlay.className = "star-overlay";

      for (let i = 0; i < 6; i++) {
        const star = document.createElement("span");

        star.className = "animated-star";
        star.textContent = "⭐";
        star.style.left = `${10 + i * 15}%`;
        star.style.top = `${45 + (i % 2) * 15}%`;
        star.style.animationDelay = `${i * 0.08}s`;

        overlay.appendChild(star);
      }

      banner.appendChild(overlay);

      // Newly unlocked milestones
      if (result.newMilestones?.length) {
        result.newMilestones.forEach(milestone => {
          const achievement = document.createElement("div");

          achievement.className = "milestone-message";
          achievement.textContent =
            `🏆 New Achievement: ${milestone.label}!`;

          banner.appendChild(achievement);
        });
      }
    }

    this.mountEl.replaceChildren(banner);
  }

  getLatencyReport() {
    return this.latency.summary();
  }
};
