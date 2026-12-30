// Data + offline resilience layer. No screen code here.
const TeacherService = (() => {
  const API_BASE = (typeof window !== "undefined" && window.PPDK_CONFIG?.apiBaseUrl) || ""; // same server as the pages
  const CACHE_KEY = "ppdk_teacher_cache_v3";
  const STUDENTS_KEY = "ppdk_teacher_students_v3";
  const LESSONS_KEY = "ppdk_lessons_v4";
  const DIRTY_KEY = "ppdk_teacher_dirty_v4"; // lesson changes not yet on the server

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
  function timeoutSignal() {
    return (typeof AbortSignal !== "undefined" && AbortSignal.timeout)
      ? AbortSignal.timeout(3000)
      : undefined;
  }
  function authHeaders() {
    try {
      const token = sessionStorage.getItem("authToken");
      return token ? { Authorization: `Bearer ${token}` } : {};
    } catch (e) { return {}; }
  }
  async function api(path, options = {}) {
    const response = await fetch(apiUrl(path), {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(),
        ...(options.headers || {})
      },
      signal: timeoutSignal()
    });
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

  async function getLessons() {
    await flushQueue(); // send offline edits first so they are not overwritten
    if (!read(DIRTY_KEY, false)) {
      try {
        const server = await api("/api/teacher/lessons");
        if (Array.isArray(server)) {
          write(LESSONS_KEY, server);
          return { lessons: server, source: "live" };
        }
      } catch (e) { /* offline or nothing saved yet */ }
    }
    const local = read(LESSONS_KEY, null);
    if (local) return { lessons: local, source: "saved" };
    return { lessons: [], source: "empty" };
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

  // One row per quiz, using the student's latest try
  function studentQuizzes(attempts) {
    const latest = new Map();
    [...attempts].sort((a, b) => a.timestamp - b.timestamp)
      .forEach(a => latest.set(a.title || a.activityId || "Quiz", a));
    return [...latest].map(([title, a]) => {
      const sum = summariseStudent([a]);
      return {
        title, accuracy: sum.accuracy, minutes: sum.minutes, points: sum.points, timestamp: a.timestamp,
        right: Number(a.score) || 0, wrong: Number(a.mistakes) || 0, answers: a.answers || []
      };
    });
  }

  // Total score per child, for all quizzes or one quiz
  function topStars(attempts, quizTitle = "") {
    const totals = new Map();
    attempts
      .filter(a => !quizTitle || (a.title || a.activityId) === quizTitle)
      .forEach(a => totals.set(a.childId, (totals.get(a.childId) || 0) + (Number(a.score) || 0)));
    return [...totals].map(([id, score]) => ({ id, score })).sort((a, b) => b.score - a.score);
  }

  // the whole lesson list is sent, so repeating a send is harmless
  async function flushQueue() {
    if (!read(DIRTY_KEY, false)) return 0;
    try {
      await api("/api/teacher/lessons", { method: "PUT", body: JSON.stringify(read(LESSONS_KEY, [])) });
      write(DIRTY_KEY, false);
      try { localStorage.removeItem(DIRTY_KEY); } catch (e) {}
      return 0;
    } catch (e) { return 1; }
  }

  async function storeLessons(lessons) {
    write(LESSONS_KEY, lessons);
    write(DIRTY_KEY, true);
    return (await flushQueue()) > 0;
  }

  async function saveLesson(lesson) {
    lesson.edited = true;
    const lessons = read(LESSONS_KEY, []).filter(l => l.id !== lesson.id);
    lessons.push({ ...lesson, savedAt: Date.now() });
    return { saved: true, queued: await storeLessons(lessons) };
  }

  async function deleteLesson(id) {
    const lessons = read(LESSONS_KEY, []).filter(l => l.id !== id);
    return { deleted: true, queued: await storeLessons(lessons) };
  }

  async function getPendingCount() {
    let local = [];
    try { local = await LocalDb.getPending(); } catch (e) {}
    return local.length + (read(DIRTY_KEY, false) ? 1 : 0);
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
    studentQuizzes,
    topStars,
    isoDate,
    classSubjectAverages,
    classQuizAverages,
    classQuestionStats,
    saveLesson,
    deleteLesson,
    flushQueue,
    getPendingCount,
    toCsv,
    mergeAttempts
  };
})();

if (typeof module !== "undefined") module.exports = TeacherService;