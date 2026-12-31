// Turn on offline support. Browsers allow it on localhost or https only.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js")
    .catch(error => console.warn("Offline pages are not available:", error.message));
}
