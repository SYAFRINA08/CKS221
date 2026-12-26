// Data and calculations. The screen code does not touch storage directly.
const sampleAttempts = [
  { student: "Aiman", date: "2026-12-21", activity: "Literacy", correct: 6, mistakes: 4, minutes: 5, points: 60 },
  { student: "Aiman", date: "2026-12-23", activity: "Numeracy", correct: 8, mistakes: 2, minutes: 4, points: 80 },
  { student: "Mei Ling", date: "2026-12-22", activity: "Cognitive", correct: 9, mistakes: 1, minutes: 3, points: 90 }
];

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; }
  catch (e) { return fallback; }
}
function getAttempts() { return load("ppdk_attempts", sampleAttempts); }
function getLessons() { return load("ppdk_lessons", []); }
function saveLessons(lessons) { localStorage.setItem("ppdk_lessons", JSON.stringify(lessons)); }

function accuracy(a) {
  const total = a.correct + a.mistakes;
  return total ? Math.round(a.correct / total * 100) : 0;
}
function summarise(list) {
  const total = { correct: 0, mistakes: 0, minutes: 0, points: 0 };
  list.forEach(a => Object.keys(total).forEach(k => total[k] += a[k]));
  total.accuracy = accuracy(total);
  return total;
}
