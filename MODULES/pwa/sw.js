// Service worker: keeps the student pages working without a connection.
// The newest file from the server is always used first; the saved copy is
// only used when the server cannot be reached.
// Student data (/api) and the Teacher Dashboard are never saved here.
const CACHE = "ppdk-pages-v3";
const HOME = "/MODULES/user_access/index.html";

// Add a line here when a new student page, script or picture is added.
const FILES = [
  "/MODULES/user_access/accessibility.css",
  "/MODULES/user_access/accessibility.js",
  "/MODULES/user_access/auth.js",
  "/MODULES/user_access/index.html",
  "/MODULES/user_access/login.html",
  "/MODULES/user_access/login.js",
  "/MODULES/user_access/student.js",
  "/MODULES/user_access/student_role.html",
  "/MODULES/user_access/user_access.css",
  "/MODULES/user_access/user_access.html",
  "/MODULES/user_access/user_access.js",
  "/MODULES/user_access/user_access_service.js",
  "/MODULES/user_access/images/LEARNING.jpeg",
  "/MODULES/user_access/images/PPDK.jpeg",
  "/MODULES/user_access/images/TEXT%20TO%20SPEECH%201.0.png",
  "/MODULES/user_access/images/adventure.png",
  "/MODULES/user_access/images/ahmad.jpg",
  "/MODULES/user_access/images/contrast.png",
  "/MODULES/user_access/images/dark%20mode%201.0.png",
  "/MODULES/user_access/images/khadijah.jpeg",
  "/MODULES/user_access/images/rewards.jpeg",
  "/MODULES/user_access/images/steve.jpeg",
  "/MODULES/user_access/images/student.png",
  "/MODULES/user_access/images/teacher.png",
  "/MODULES/game_engine/activityController.js",
  "/MODULES/game_engine/index.html",
  "/MODULES/game_engine/style.css",
  "/MODULES/game_engine/images/image.png",
  "/MODULES/feedback_reward/audioPlayer.js",
  "/MODULES/feedback_reward/backgroundMusic.js",
  "/MODULES/feedback_reward/rewards.html",
  "/MODULES/feedback_reward/assets/background.wav",
  "/MODULES/feedback_reward/assets/language.wav",
  "/MODULES/feedback_reward/assets/matching.wav",
  "/MODULES/feedback_reward/assets/shapes.wav",
  "/MODULES/feedback_reward/index.js",
  "/MODULES/feedback_reward/latencyMonitor.js",
  "/MODULES/feedback_reward/assets/nudge.wav",
  "/MODULES/feedback_reward/assets/success.wav",
  "/MODULES/feedback_reward_service/feedbackRewardService.js",
  "/MODULES/feedback_reward_service/milestoneGenerator.js",
  "/MODULES/feedback_reward_service/rewardLedger.js",
  "/MODULES/progress_tracker/localDb.js",
  "/MODULES/progress_tracker/progress_tracker.js",
  "/MODULES/progress_tracker/statusBadge.js",
  "/MODULES/pwa/manifest.json",
  "/MODULES/pwa/register.js",
  "/MODULES/pwa/icon-192.png",
  "/MODULES/pwa/icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {

    event.waitUntil(

        caches.keys()

            .then(names => Promise.all(

                names

                    .filter(name =>
                        name.startsWith("ppdk-pages-") &&
                        name !== CACHE
                    )

                    .map(name => caches.delete(name))

            ))

            .then(() => self.clients.claim())

    );

});

self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;

  if (url.pathname === "/") {
    event.respondWith(fetch(event.request).catch(() => Response.redirect(HOME)));
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(serverFirst(event, url.pathname));
  }
});

async function serverFirst(event, path) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(event.request);
    if (response.status === 200) event.waitUntil(cache.put(path, response.clone()));
    return response;
  } catch (error) {
    return (await cache.match(path)) || Response.error();
  }
}
