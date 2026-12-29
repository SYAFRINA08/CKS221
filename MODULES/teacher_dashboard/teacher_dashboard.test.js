// Run: node --test
const test = require("node:test");
const assert = require("node:assert");

const store = {};
global.localStorage = {
  getItem: k => store[k] ?? null,
  setItem: (k, v) => { store[k] = v; }
};

const s = require("./teacher_dashboard_service");

test("summarises student time, accuracy and points", () => {
  const r = s.summariseStudent([
    { score: 6, mistakes: 4, durationSeconds: 300, rewardPoints: 12 },
    { score: 8, mistakes: 2, durationSeconds: 240, rewardPoints: 16 }
  ]);
  assert.deepStrictEqual([r.minutes, r.accuracy, r.points], [9, 70, 28]);
});

test("merges server and local attempts without duplicates", () => {
  const r = { attemptId: "a", timestamp: 1 };
  assert.strictEqual(s.mergeAttempts([r], [r]).length, 1);
});

test("computes class subject averages and overall", () => {
  const res = s.classSubjectAverages([
    { activityId: "Mathematics", score: 8, mistakes: 2 },
    { activityId: "Language", score: 7, mistakes: 3 },
    { activityId: "Matching", score: 8, mistakes: 2 }
  ]);
  assert.strictEqual(res.rows.length, 3);
  assert.ok(res.overall >= 70 && res.overall <= 85);
});

test("computes class quiz averages and identifies hardest quiz", () => {
  const rows = s.classQuizAverages([
    { title: "Count the apples", score: 2, mistakes: 1 },
    { title: "Match the letters", score: 4, mistakes: 1 }
  ]);
  assert.strictEqual(rows[0].title, "Count the apples");
  assert.strictEqual(rows[0].hardest, true);
});

test("computes per-question class correct and wrong counts", () => {
  const stats = s.classQuestionStats([
    { title: "Count the apples", answers: [{ question: "How many apples?", correct: true }, { question: "Which has more?", correct: false }] },
    { title: "Count the apples", answers: [{ question: "How many apples?", correct: true }, { question: "Which has more?", correct: true }] }
  ], "Count the apples");
  assert.strictEqual(stats[0].correct, 2);
  assert.strictEqual(stats[1].correct, 1);
  assert.strictEqual(stats[1].wrong, 1);
});

test("offline lesson save queues for later sync", async () => {
  global.fetch = async () => { throw new Error("offline"); };
  const res = await s.saveLesson({ id: "l1", title: "Test", subject: "Mathematics" });
  assert.deepStrictEqual([res.saved, res.queued], [true, true]);
  const pending = await s.getPendingCount();
  assert.ok(pending >= 1);
});

test("CSV escapes formula injection", () => {
  const csv = s.toCsv([["=1+1", "normal"]]);
  assert.match(csv, /"'=1\+1"/);
});
test("shows no invented values when there is no data", () => {
  const r = s.summariseStudent([]);
  assert.deepStrictEqual([r.minutes, r.points], [null, null]);
});

test("filters lessons by student and search text", () => {
  const lessons = [
    { id: "1", date: "2027-01-05", time: "10:00", subject: "Language", title: "Letters", assigned: ["Student02"] },
    { id: "2", date: "2027-01-05", time: "09:00", subject: "Mathematics", title: "Apples", assigned: ["all"] }
  ];
  assert.deepStrictEqual(s.filterLessons(lessons, { studentId: "Student01" }).map(l => l.id), ["2"]);
  assert.deepStrictEqual(s.filterLessons(lessons, { query: "lett" }).map(l => l.id), ["1"]);
  assert.deepStrictEqual(s.filterLessons(lessons).map(l => l.id), ["2", "1"]);
});

test("keeps the latest try per quiz and ranks stars", () => {
  const list = [
    { childId: "a", title: "Q", score: 2, mistakes: 2, timestamp: 1 },
    { childId: "a", title: "Q", score: 4, mistakes: 0, timestamp: 2 },
    { childId: "b", title: "Q", score: 3, mistakes: 1, timestamp: 1 }
  ];
  assert.strictEqual(s.studentQuizzes(list.filter(a => a.childId === "a"))[0].accuracy, 100);
  assert.deepStrictEqual(s.topStars(list).map(x => x.id), ["a", "b"]);
});
