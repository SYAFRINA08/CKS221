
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
  padding: 25px;
  margin: 15px 0;
  border-radius: 24px;
  text-align: center;
  overflow: hidden;
  animation: feedbackPop 0.3s ease-out;
  font-family: inherit;
  box-shadow: 0 5px 14px rgba(67, 124, 144, 0.12);
}
     .feedback-success {
  background: #FFFDF5;
  border: 2px solid #F3B73F;
  color: #1F333D;
}

   .feedback-nudge {
  background: #FFFFFF;
  border: 2px solid #CDE7F0;
  color: #2B414D;
}
      .feedback-icon {
  font-size: 46px;
  display: block;
  margin-bottom: 10px;
  filter: drop-shadow(0 3px 2px rgba(243, 183, 63, 0.2));
}
     .feedback-title {
  font-size: 24px;
  font-weight: 800;
  margin-bottom: 8px;
  color: #49823C;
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
  margin-top: 14px;
  padding: 12px 16px;
  border-radius: 16px;
  background: #FFF4D6;
  border: 1.5px solid #F3B73F;
  color: #49823C;
  font-weight: bold;
  box-shadow: 0 3px 8px rgba(243, 183, 63, 0.12);
}
      /* Calm View and reduced motion: no floating stars */
      .calm-mode .star-overlay { display: none; }
      @media (prefers-reduced-motion: reduce) {
        .star-overlay { display: none; }
      }

      .high-contrast .feedback-banner,
      .high-contrast .feedback-banner * {
        background: #000000;
        color: #fff937;
        border-color: #fff937;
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
/* Calm Mode */
body.calm-mode .feedback-banner {
  animation: none;
}

body.calm-mode .star-overlay {
  display: none;
}

/* Device reduced-motion preference */
@media (prefers-reduced-motion: reduce) {
  .feedback-banner {
    animation: none;
  }

  .star-overlay {
    display: none;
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
  questionId,
  isCorrect,
  attemptIndex = 0,
  praise = "" // the lesson's own message for a correct answer
}) {
  const finishMeasure = this.latency.start(
    isCorrect ? "correct_feedback" : "nudge_feedback"
  );

  const result = this.service.processAttempt({
    childId,
    activityId,
    questionId,
    isCorrect,
    attemptIndex
  });

  if (isCorrect && praise) result.message = praise;

  // a correct answer always gets the happy sound, also when replaying
  this.audio.play(isCorrect ? "success" : "nudge");

  this.renderBanner(result);

  const metric = finishMeasure();

  return { result, metric };
}
  renderBanner(result) {
    if (!this.mountEl) return;

const isReward = result.status === "reward";
const isAlreadyRewarded = result.status === "already_rewarded";

    const banner = document.createElement("div");
    banner.className = `feedback-banner ${
      isReward || isAlreadyRewarded ? "feedback-success" : "feedback-nudge"
    }`;

    // the page element that holds the banner is the live region

    const icon = document.createElement("span");
    icon.className = "feedback-icon";
icon.textContent = isReward ? "🌟" : isAlreadyRewarded ? "⭐" : "💚";

    const title = document.createElement("div");
    title.className = "feedback-title";
    title.textContent = isReward
  ? "You Earned a Star!"
  : isAlreadyRewarded
    ? "Correct!"
    : "Keep Trying!";

    const message = document.createElement("div");
    message.className = "feedback-message";
    message.textContent = result.message;

banner.append(icon, title);

if (!isReward && !isAlreadyRewarded) {
  banner.appendChild(message);
}
    if (isReward) {
      const points = document.createElement("div");
      points.className = "feedback-points";
 points.textContent =
  `+${result.pointsAwarded} points | ⭐ ${result.totalStars} ${result.totalStars === 1 ? "star" : "stars"}`;

      banner.appendChild(points);

      // Star animation
      const overlay = document.createElement("div");
      overlay.className = "star-overlay";
      overlay.setAttribute("aria-hidden", "true");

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
