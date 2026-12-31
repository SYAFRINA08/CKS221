window.BackgroundMusic = {
  audio: null,
  currentTrack: null,

  tracks: {
    "mathematics": "background.wav",
    "language": "language.wav",
    "matching": "matching.wav",
    "shapes and colours": "shapes.wav"
  },

  start(subject = "") {
    if (document.body.classList.contains("calm-mode")) {
      this.stop();
      return;
    }

    const subjectKey = String(subject || "")
      .trim()
      .toLowerCase();

    const track = this.tracks[subjectKey] 
      || "background.wav";

    // Change music when switching subjects
    if (!this.audio || this.currentTrack !== track) {
      this.stop();

      this.audio = new Audio(
        `../feedback_reward/assets/${track}?v=3`
      );

      this.currentTrack = track;
      this.audio.loop = true;
      this.audio.volume = 0.45;
    }

    this.audio.play().catch(error => {
      console.warn("Background music:", error);
    });
  },

  stop() {
    if (this.audio) {
      this.audio.pause();
      this.audio.currentTime = 0;
    }
  }
};

// Stop music when Calm Mode is enabled
const musicObserver = new MutationObserver(() => {
  if (document.body.classList.contains("calm-mode")) {
    window.BackgroundMusic.stop();
  }
});

musicObserver.observe(document.body, {
  attributes: true,
  attributeFilter: ["class"]
});

// Stop music when leaving the page
window.addEventListener("pagehide", () => {
  window.BackgroundMusic.stop();
});