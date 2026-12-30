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
  assert.deepStrictEqual([r.minutes, r.accuracy, r.points], [9, 70, 280]);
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

test("ranks stars", () => {
  const list = [
    { childId: "a", title: "Q", score: 2, mistakes: 2, timestamp: 1 },
    { childId: "a", title: "Q", score: 4, mistakes: 0, timestamp: 2 },
    { childId: "b", title: "Q", score: 3, mistakes: 1, timestamp: 1 }
  ];
  assert.deepStrictEqual(s.topStars(list).map(x => x.id), ["a", "b"]);
});

test("student history keeps every try, newest first, and filters by quiz and period", () => {
  const now = new Date(2026, 11, 30, 14, 0);
  const at = (day, hour = 9) => new Date(2026, 11, day, hour).getTime();
  const list = [
    { attemptId: "1", title: "Q", activityId: "Mathematics", score: 1, mistakes: 3, durationSeconds: 90, rewardPoints: 1, timestamp: at(1) },
    { attemptId: "2", title: "Q", activityId: "Mathematics", score: 4, mistakes: 0, durationSeconds: 60, rewardPoints: 4, timestamp: at(30) },
    { attemptId: "3", title: "W", activityId: "Language", score: 2, mistakes: 2, timestamp: at(24, 0) },
    { attemptId: "4", title: "W", activityId: "Language", score: 2, mistakes: 2, timestamp: at(23, 23) }
  ];
  const ids = options => s.studentHistory(list, { now, ...options }).map(r => r.id);
  assert.deepStrictEqual(ids(), ["2", "3", "4", "1"]);
  assert.deepStrictEqual(ids({ quiz: "Q" }), ["2", "1"]);
  assert.deepStrictEqual(ids({ days: 1 }), ["2"]);
  assert.deepStrictEqual(ids({ days: 7 }), ["2", "3"]);
  const first = s.studentHistory(list, { now, quiz: "Q" })[1];
  assert.deepStrictEqual([first.right, first.wrong, first.accuracy, first.seconds, first.points], [1, 3, 25, 90, 10]);
});

test("history CSV has one line per try with results, mistakes and time", () => {
  const rows = s.studentHistory([{ attemptId: "1", title: "Q", activityId: "Mathematics", score: 1, mistakes: 1,
    durationSeconds: 72, rewardPoints: 1, timestamp: new Date(2026, 11, 30, 9, 5).getTime(),
    answers: [{ question: "A?", correct: true }, { question: "B?", correct: false }] }]);
  assert.deepStrictEqual(s.historyCsvRows("Ahmad", rows)[1],
    ["Ahmad", "2026-12-30", "09:05", "Q", "Mathematics", 1, 1, 2, 50, 72, 10, "B?"]);
});

test("time spent is easy to read", () => {
  assert.deepStrictEqual([0, 45, 60, 72].map(s.durationLabel), ["-", "45 s", "1 min", "1 min 12 s"]);
});

test("Overall page CSVs list each question and each student", () => {
  assert.deepStrictEqual(s.questionCsvRows("Q", [{ no: 1, question: "A?", correct: 3, wrong: 1 }])[1],
    ["Q", 1, "A?", 3, 1, 75]);
  const rows = s.leaderboardCsvRows("", [
    { name: "Ahmad", attempts: 2, stars: 5, accuracy: 63 }, { name: "Steve", attempts: 0, stars: 0, accuracy: 0 }]);
  assert.deepStrictEqual(rows.slice(1), [["Ahmad", "All quizzes", 2, 5, 63], ["Steve", "All quizzes", 0, 0, ""]]);
});

test("answers CSV has one line per question for every try", () => {
  const rows = s.studentHistory([1, 2].map(n => ({ attemptId: String(n), title: "Q", score: 1, mistakes: 1,
    timestamp: new Date(2026, 11, 28 + n, 9, 5).getTime(),
    answers: [{ question: "A?", correct: true }, { question: "B?", correct: false }] })));
  const csv = s.answersCsvRows("Ahmad", rows);
  assert.strictEqual(csv.length, 5);
  assert.deepStrictEqual(csv[2], ["Ahmad", "2026-12-30", "09:05", "Q", 2, "B?", "Wrong"]);
});

test("leaderboard stars are the reward points, so replays do not add stars", () => {
  const list = [
    { childId: "a", title: "Q", score: 4, mistakes: 0, rewardPoints: 4 },
    { childId: "a", title: "Q", score: 4, mistakes: 0, rewardPoints: 0 }
  ];
  assert.deepStrictEqual(s.topStars(list), [{ id: "a", score: 4 }]);
});

test("an ended login is noticed, and the change stays in the queue", async () => {
  global.fetch = async () => ({ ok: false, status: 401 });
  const res = await s.saveLesson({ id: "l2", title: "Kept", subject: "Language" });
  assert.deepStrictEqual([res.queued, s.sessionEnded()], [true, true]);
});

test("points use the game's own number when it is there", () => {
  const r = s.summariseStudent([{ score: 1, mistakes: 0, rewardPoints: 1, pointsEarned: 10 }, { score: 1, mistakes: 0, rewardPoints: 2 }]);
  assert.strictEqual(r.points, 30);
});
