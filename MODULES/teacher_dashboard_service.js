// Data + offline resilience layer. No screen code here.
const TeacherService = (() => {
  const API_BASE = (typeof window !== "undefined" && window.PPDK_CONFIG?.apiBaseUrl) || ""; // same server as the pages
  const CACHE_KEY = "ppdk_teacher_cache_v3";
  const STUDENTS_KEY = "ppdk_teacher_students_v3";
  const LESSONS_KEY = "ppdk_lessons_v4";
  const PENDING_KEY = "ppdk_lesson_changes_v5"; // { lessonId: lesson, or null when deleted } not yet on the server
  const OLD_DIRTY_KEY = "ppdk_teacher_dirty_v4"; // older versions re-sent the whole list; no longer used

  // Local calendar date as YYYY-MM-DD
  function isoDate(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  const DEFAULT_STUDENTS = [
    { id: "Student01", name: "Ahmad", avatar: "👦" },
    { id: "Student02", name: "Khadijah", avatar: "👧" },
    { id: "Student03", name: "Steve", avatar: "🧒" }
  ];

  // same ids, titles and categories as ../game_engine/activities.json
  const GAME_ACTIVITIES = {
    "number-forest": { title: "Number Forest", subject: "Mathematics" },
    "word-valley": { title: "Word Valley", subject: "Language" },
    "puzzle-lake": { title: "Puzzle Lake", subject: "Matching" },
    "colour-garden": { title: "Colour Garden", subject: "Shapes and Colours" }
  };

  // results arrive with the game's activity id, so show its title and category
  function fromGame(attempt) {
    const game = GAME_ACTIVITIES[attempt.activityId];
    // the name saved with the result wins, so a renamed game shows its new name
    if (game) return { ...attempt, title: attempt.title || game.title, activityId: attempt.subject || game.subject };
    // teacher lessons carry their own subject
    return attempt.subject ? { ...attempt, activityId: attempt.subject } : attempt;
  }

  function apiUrl(path) { return API_BASE + path; }
  function timeoutSignal(ms) {
    return (typeof AbortSignal !== "undefined" && AbortSignal.timeout)
      ? AbortSignal.timeout(ms)
      : undefined;
  }

  let loggedOut = false; // the server no longer knows this login
  const sessionEnded = () => loggedOut;

  async function api(path, { timeout = 3000, ...options } = {}) {
    const response = await fetch(apiUrl(path), {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      },
      signal: timeoutSignal(timeout)
    });
    loggedOut = response.status === 401;
    if (!response.ok) throw new Error("Server replied " + response.status);
    return response.json();
  }

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; }
    catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }

  function mergeAttempts(server, local) {
    const map = new Map();
    local.concat(server).forEach(a => map.set(a.attemptId, a));
    return [...map.values()].sort((a, b) => b.timestamp - a.timestamp);
  }

  async function getStudents() {
    try {
      const students = await api("/api/teacher/students");
      write(STUDENTS_KEY, students);
      return { students, source: "live" };
    } catch (e) {
      const cached = read(STUDENTS_KEY, null);
      if (cached?.length) return { students: cached, source: "saved" };
      return { students: DEFAULT_STUDENTS, source: "sample" };
    }
  }

  // put this browser's unsent changes on top of a lesson list
  function applyChanges(lessons, changes) {
    return lessons.filter(l => !(l.id in changes))
      .concat(Object.values(changes).filter(Boolean));
  }

  async function getLessons() {
    try { localStorage.removeItem(OLD_DIRTY_KEY); } catch (e) {}
    await flushQueue(); // send offline edits first
    let lessons = read(LESSONS_KEY, []);
    let source = lessons.length ? "saved" : "empty";
    try {
      const server = await api("/api/teacher/lessons");
      if (Array.isArray(server)) {
        write(LESSONS_KEY, server);
        lessons = server;
        source = "live";
      }
    } catch (e) { /* offline: use the last copy */ }
    const changes = read(PENDING_KEY, {});
    return { lessons: applyChanges(lessons, changes), source, pending: Object.keys(changes).length };
  }

  // real results from the server (or its last copy) plus everything played on this device
  async function getAttempts(childId = null) {
    let server = [];
    let source = "live";
    try {
      server = await api("/api/teacher/progress/all");
      write(CACHE_KEY, server);
    } catch (e) {
      server = read(CACHE_KEY, []);
      source = "saved";
    }

    let local = [];
    try { local = await LocalDb.getAll(); } catch (e) {}

    let combined = mergeAttempts(server, local).map(fromGame);
    if (!combined.length) source = "empty";
    return { attempts: combined.filter(a => !childId || a.childId === childId), source };
  }

  function accuracy(correct, mistakes) {
    const total = Number(correct) + Number(mistakes);
    return total ? Math.round((Number(correct) / total) * 100) : 0;
  }

  function summariseStudent(attempts) {
    let seconds = 0, correct = 0, mistakes = 0, points = 0;
    attempts.forEach(a => {
      seconds += Number(a.durationSeconds) || 0;
      correct += Number(a.score) || 0;
      mistakes += Number(a.mistakes) || 0;
      points += Number(a.rewardPoints) || 0;
    });
    return {
      minutes: seconds ? Math.max(1, Math.round(seconds / 60)) : null,
      accuracy: accuracy(correct, mistakes),
      points: attempts.some(a => a.rewardPoints != null) ? points : null,
      attempts: attempts.length
    };
  }

  // Subject averages for Class Progress card (same categories as the game)
  function classSubjectAverages(attempts) {
    const map = new Map();
    attempts.forEach(a => {
      const subject = a.activityId || "Other";
      const cur = map.get(subject) || { correct: 0, mistakes: 0 };
      cur.correct += Number(a.score) || 0;
      cur.mistakes += Number(a.mistakes) || 0;
      map.set(subject, cur);
    });

    const rows = [...map.entries()].map(([subject, v]) => ({
      subject,
      avg: accuracy(v.correct, v.mistakes)
    }));

    const overall = rows.length
      ? Math.round(rows.reduce((s, r) => s + r.avg, 0) / rows.length)
      : 0;

    return { rows, overall };
  }

  function classQuizAverages(attempts) {
    const byTitle = new Map();
    attempts.forEach(a => {
      const title = a.title || a.activityId || "Quiz";
      if (!byTitle.has(title)) byTitle.set(title, { correct: 0, mistakes: 0 });
      const item = byTitle.get(title);
      item.correct += Number(a.score) || 0;
      item.mistakes += Number(a.mistakes) || 0;
    });

    const rows = [...byTitle.entries()].map(([title, v]) => ({
      title,
      avg: accuracy(v.correct, v.mistakes),
      correct: v.correct,
      mistakes: v.mistakes
    })).sort((a, b) => a.avg - b.avg);

    return rows.map((r, i) => ({
      ...r,
      hardest: i === 0 && rows.length > 1
    }));
  }

  function classQuestionStats(attempts, quizTitle) {
    const relevant = quizTitle
      ? attempts.filter(a => (a.title || a.activityId) === quizTitle)
      : attempts;
    const map = new Map();
    relevant.forEach(a => {
      (a.answers || []).forEach(ans => {
        if (!map.has(ans.question)) map.set(ans.question, { correct: 0, wrong: 0 });
        const row = map.get(ans.question);
        if (ans.correct) row.correct++; else row.wrong++;
      });
    });
    return [...map.entries()].map(([question, counts], idx) => ({
      no: idx + 1,
      question,
      correct: counts.correct,
      wrong: counts.wrong
    }));
  }

  // Lessons screen: filter by day / student / search text, then sort
  function filterLessons(lessons, { date = null, studentId = "all", query = "", sort = "time" } = {}) {
    const q = query.trim().toLowerCase();
    return lessons
      .filter(l => !date || l.date === date)
      .filter(l => studentId === "all" || l.assigned?.includes("all") || l.assigned?.includes(studentId))
      .filter(l => !q || `${l.title} ${l.subject}`.toLowerCase().includes(q))
      .sort((a, b) => sort === "time"
        ? (a.date + a.time).localeCompare(b.date + b.time)
        : String(a[sort]).localeCompare(String(b[sort])));
  }

  // Seconds as text, e.g. 72 -> "1 min 12 s"
  function durationLabel(seconds) {
    const s = Math.round(Number(seconds) || 0);
    if (!s) return "-";
    return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ""}`;
  }

  // Student history: every try (not only the latest), newest first.
  // days: 0 = all time, 1 = today, 7 = today and the 6 days before it
  function studentHistory(attempts, { quiz = "", days = 0, now = new Date() } = {}) {
    const from = days
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1)).getTime()
      : 0;
    return attempts
      .map(a => {
        const right = Number(a.score) || 0;
        const wrong = Number(a.mistakes) || 0;
        return {
          id: a.attemptId, title: a.title || a.activityId || "Quiz", subject: a.activityId || "Other",
          timestamp: Number(a.timestamp) || 0, right, wrong, total: right + wrong,
          accuracy: accuracy(right, wrong), seconds: Number(a.durationSeconds) || 0,
          points: a.rewardPoints ?? null, answers: a.answers || []
        };
      })
      .filter(r => (!quiz || r.title === quiz) && r.timestamp >= from)
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  function timeOf(timestamp) {
    const d = new Date(timestamp);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  // One CSV line per try
  function historyCsvRows(studentName, rows) {
    return [
      ["Student", "Date", "Time", "Activity", "Subject", "Correct", "Mistakes", "Questions",
        "Accuracy (%)", "Time spent (seconds)", "Points", "Questions to practise"],
      ...rows.map(r => [
        studentName, isoDate(new Date(r.timestamp)), timeOf(r.timestamp), r.title, r.subject,
        r.right, r.wrong, r.total, r.accuracy, r.seconds || "", r.points ?? "",
        r.answers.filter(a => !a.correct).map(a => a.question).join("; ")
      ])
    ];
  }

  // One CSV line per answered question, for every try in the list
  function answersCsvRows(studentName, rows) {
    return [
      ["Student", "Date", "Time", "Activity", "No", "Question", "Result"],
      ...rows.flatMap(r => r.answers.map((a, i) => [
        studentName, isoDate(new Date(r.timestamp)), timeOf(r.timestamp), r.title,
        i + 1, a.question, a.correct ? "Correct" : "Wrong"
      ]))
    ];
  }

  // Overall page: one CSV line per question
  function questionCsvRows(quizTitle, stats) {
    return [
      ["Quiz", "No", "Question", "Right", "Wrong", "Right (%)"],
      ...stats.map(r => [quizTitle, r.no, r.question, r.correct, r.wrong, accuracy(r.correct, r.wrong)])
    ];
  }

  // Overall page: one CSV line per student, in leaderboard order
  function leaderboardCsvRows(quizTitle, board) {
    return [
      ["Student", "Quiz", "Activities done", "Stars", "Accuracy (%)"],
      ...board.map(s => [s.name, quizTitle || "All quizzes", s.attempts, s.stars, s.attempts ? s.accuracy : ""])
    ];
  }

  // Reward stars per child, for all quizzes or one quiz: the same total the child
  // sees in the game, so playing a finished quiz again does not add stars
  function topStars(attempts, quizTitle = "") {
    const totals = new Map();
    attempts
      .filter(a => !quizTitle || (a.title || a.activityId) === quizTitle)
      .forEach(a => totals.set(a.childId, (totals.get(a.childId) || 0) + (Number(a.rewardPoints ?? a.score) || 0)));
    return [...totals].map(([id, score]) => ({ id, score })).sort((a, b) => b.score - a.score);
  }

  // Only the changed lessons are applied to the server's current list,
  // so an old copy in this browser can never replace newer lessons.
  async function sendChanges(extra) {
    const changes = { ...read(PENDING_KEY, {}), ...extra };
    if (!Object.keys(changes).length) return 0;
    try {
      const server = await api("/api/teacher/lessons");
      if (!Array.isArray(server)) return 1;
      const lessons = applyChanges(server, changes);
      await api("/api/teacher/lessons", { method: "PUT", body: JSON.stringify(lessons), timeout: 20000 });
      write(LESSONS_KEY, lessons);
      // keep anything that was changed again while this was being sent
      const left = Object.fromEntries(Object.entries(read(PENDING_KEY, {}))
        .filter(([id, value]) => JSON.stringify(value) !== JSON.stringify(changes[id])));
      write(PENDING_KEY, left);
      return Object.keys(left).length ? 1 : 0;
    } catch (e) { return 1; }
  }

  // one send at a time
  let sending = Promise.resolve();
  function flushQueue(extra = {}) {
    sending = sending.then(() => sendChanges(extra));
    return sending;
  }

  // saved is false only when neither the server nor this browser could keep the change
  async function storeChange(id, value) {
    const change = { [id]: value };
    const kept = write(PENDING_KEY, { ...read(PENDING_KEY, {}), ...change });
    const queued = (await flushQueue(kept ? {} : change)) > 0;
    return { saved: kept || !queued, queued };
  }

  function saveLesson(lesson) {
    return storeChange(lesson.id, { ...lesson, edited: true, savedAt: Date.now() });
  }

  async function deleteLesson(id) {
    const { saved, queued } = await storeChange(id, null);
    return { deleted: saved, queued };
  }

  // Children's data must not stay on a shared device after logout.
  // Lesson changes that are not on the server yet are kept.
  function clearSavedCopies() {
    [CACHE_KEY, STUDENTS_KEY, LESSONS_KEY].forEach(key => {
      try { localStorage.removeItem(key); } catch (e) {}
    });
  }

  async function getPendingCount() {
    let local = [];
    try { local = await LocalDb.getPending(); } catch (e) {}
    return local.length + Object.keys(read(PENDING_KEY, {})).length;
  }

  function toCsv(rows) {
    const cell = v => {
      let text = String(v ?? "");
      if (/^[=+\-@]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    return rows.map(r => r.map(cell).join(",")).join("\n");
  }

  return {
    getStudents,
    getLessons,
    getAttempts,
    accuracy,
    summariseStudent,
    filterLessons,
    durationLabel,
    timeOf,
    studentHistory,
    historyCsvRows,
    answersCsvRows,
    questionCsvRows,
    leaderboardCsvRows,
    topStars,
    isoDate,
    classSubjectAverages,
    classQuizAverages,
    classQuestionStats,
    saveLesson,
    deleteLesson,
    flushQueue,
    getPendingCount,
    clearSavedCopies,
    sessionEnded,
    toCsv,
    mergeAttempts
  };
})();

if (typeof module !== "undefined") module.exports = TeacherService;
