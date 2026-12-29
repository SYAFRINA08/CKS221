// Data + offline resilience layer. No screen code here.
const TeacherService = (() => {
  const API_BASE = (typeof window !== "undefined" && window.PPDK_CONFIG?.apiBaseUrl) || "http://localhost:3001";
  const CACHE_KEY = "ppdk_teacher_cache_v3";
  const STUDENTS_KEY = "ppdk_teacher_students_v3";
  const LESSONS_KEY = "ppdk_lessons_v3";
  const QUEUE_KEY = "ppdk_teacher_queue_v3";

  // Local calendar date as YYYY-MM-DD
  function isoDate(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  const DEFAULT_STUDENTS = [
    { id: "Student01", name: "Ahmad", avatar: "👦" },
    { id: "Student02", name: "Khadijah", avatar: "👧" },
    { id: "Student03", name: "Steve", avatar: "🧒" }
  ];

  const DEFAULT_LESSONS = [
    {
      id: "les-1",
      title: "Count the apples",
      subject: "Numeracy",
      time: "09:00",
      date: isoDate(),
      description: "Count the apples and select the correct answer.",
      assigned: ["Student01", "Student03"],
      image: "🍎🍎🍎",
      color: "purple",
      questions: [
        { id: "q1", text: "4 × 9 = ?", answers: [{ text: "31", correct: false }, { text: "36", correct: true }, { text: "20", correct: false }] },
        { id: "q2", text: "How many apples?", answers: [{ text: "3", correct: true }, { text: "2", correct: false }] }
      ]
    },
    {
      id: "les-2",
      title: "Match the letters",
      subject: "Literacy",
      time: "10:00",
      date: isoDate(),
      description: "Match uppercase letters with the right blocks.",
      assigned: ["Student02"],
      image: "🅰️🅱️🅲",
      color: "green",
      questions: [
        { id: "q1", text: "Find A", answers: [{ text: "A", correct: true }, { text: "B", correct: false }] }
      ]
    },
    {
      id: "les-3",
      title: "Feelings faces",
      subject: "Social",
      time: "11:00",
      date: isoDate(),
      description: "Identify happy, calm and sad faces.",
      assigned: ["all"],
      image: "🙂😐🙁",
      color: "yellow",
      questions: [
        { id: "q1", text: "Which face is happy?", answers: [{ text: "🙂", correct: true }, { text: "🙁", correct: false }] }
      ]
    }
  ];

  const DEFAULT_ATTEMPTS = [
    {
      attemptId: "att-1",
      childId: "Student01",
      lessonId: "les-1",
      activityId: "Numeracy",
      title: "Count the apples",
      score: 8,
      mistakes: 2,
      durationSeconds: 240,
      rewardPoints: 40,
      timestamp: Date.parse("2026-12-28T09:15:00"),
      syncStatus: "synced",
      answers: [
        { question: "How many apples?", correct: true },
        { question: "Which has more?", correct: false },
        { question: "What comes after 4?", correct: true }
      ]
    },
    {
      attemptId: "att-2",
      childId: "Student01",
      lessonId: "les-2",
      activityId: "Literacy",
      title: "Match the letters",
      score: 6,
      mistakes: 4,
      durationSeconds: 180,
      rewardPoints: 25,
      timestamp: Date.parse("2026-12-27T10:15:00"),
      syncStatus: "synced",
      answers: [
        { question: "Find A", correct: true },
        { question: "Find B", correct: false }
      ]
    },
    {
      attemptId: "att-3",
      childId: "Student01",
      lessonId: "les-3",
      activityId: "Social",
      title: "Feelings faces",
      score: 9,
      mistakes: 1,
      durationSeconds: 300,
      rewardPoints: 25,
      timestamp: Date.parse("2026-12-26T11:15:00"),
      syncStatus: "synced",
      answers: [{ question: "Which face is happy?", correct: true }]
    },
    {
      attemptId: "att-4",
      childId: "Student02",
      lessonId: "les-1",
      activityId: "Numeracy",
      title: "Count the apples",
      score: 7,
      mistakes: 3,
      durationSeconds: 220,
      rewardPoints: 30,
      timestamp: Date.parse("2026-12-28T09:20:00"),
      syncStatus: "synced",
      answers: [
        { question: "How many apples?", correct: true },
        { question: "Which has more?", correct: true },
        { question: "What comes after 4?", correct: false }
      ]
    },
    {
      attemptId: "att-5",
      childId: "Student03",
      lessonId: "les-1",
      activityId: "Numeracy",
      title: "Count the apples",
      score: 5,
      mistakes: 5,
      durationSeconds: 260,
      rewardPoints: 20,
      timestamp: Date.parse("2026-12-28T09:25:00"),
      syncStatus: "synced",
      answers: [
        { question: "How many apples?", correct: true },
        { question: "Which has more?", correct: false },
        { question: "What comes after 4?", correct: false }
      ]
    }
  ];

  DEFAULT_ATTEMPTS.forEach(a => {
    a.score = a.answers.filter(x => x.correct).length;
    a.mistakes = a.answers.length - a.score;
  });

  // Built-in sample lessons always show on today's date until the teacher edits them
  function rollSamples(lessons) {
    return lessons.map(l => /^les-[123]$/.test(l.id) && !l.edited ? { ...l, date: isoDate() } : l);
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
    const local = read(LESSONS_KEY, null);
    try {
      const server = await api("/api/teacher/lessons");
      if (Array.isArray(server) && server.length) {
        write(LESSONS_KEY, server);
        return { lessons: server, source: "live" };
      }
    } catch (e) { /* offline */ }
    if (local?.length) return { lessons: rollSamples(local), source: "saved" };
    write(LESSONS_KEY, DEFAULT_LESSONS);
    return { lessons: DEFAULT_LESSONS, source: "sample" };
  }

  async function getAttempts(childId = null) {
    let server = [];
    let source = "live";
    try {
      const path = childId
        ? `/api/teacher/students/${encodeURIComponent(childId)}/progress`
        : "/api/progress/all";
      const res = await fetch(apiUrl(path), {
        headers: authHeaders(),
        signal: timeoutSignal()
      });
      if (!res.ok) throw new Error("Server " + res.status);
      server = await res.json();
      if (!Array.isArray(server)) throw new Error("Unexpected server data");
      write(CACHE_KEY, server);
    } catch (e) {
      const cached = read(CACHE_KEY, null);
      if (cached?.length) { server = cached; source = "saved"; }
      else { server = DEFAULT_ATTEMPTS; source = "sample"; }
    }

    let pending = [];
    try { pending = await LocalDb.getPending(); } catch (e) {}

    const combined = mergeAttempts(server, pending)
      .filter(a => !childId || a.childId === childId);

    if (!combined.length) {
      const fallback = childId
        ? DEFAULT_ATTEMPTS.filter(a => a.childId === childId)
        : DEFAULT_ATTEMPTS;
      return { attempts: fallback, source: "sample" };
    }
    return { attempts: combined, source };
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

  // Subject averages for Class Progress card (Numeracy, Literacy, Social)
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

  function enqueue(op) {
    const q = read(QUEUE_KEY, []);
    q.push(op);
    write(QUEUE_KEY, q);
  }

  async function saveLesson(lesson) {
    lesson.edited = true;
    const lessons = read(LESSONS_KEY, DEFAULT_LESSONS);
    const idx = lessons.findIndex(l => l.id === lesson.id);
    if (idx >= 0) lessons[idx] = lesson; else lessons.push(lesson);
    write(LESSONS_KEY, lessons);

    try {
      await api("/api/teacher/lessons", {
        method: "POST",
        body: JSON.stringify(lesson)
      });
      return { saved: true, queued: false };
    } catch (e) {
      enqueue({ op: "saveLesson", lesson });
      return { saved: true, queued: true };
    }
  }

  async function deleteLesson(id) {
    const lessons = read(LESSONS_KEY, DEFAULT_LESSONS).filter(l => l.id !== id);
    write(LESSONS_KEY, lessons);

    try {
      await api(`/api/teacher/lessons/${encodeURIComponent(id)}`, { method: "DELETE" });
      return { deleted: true, queued: false };
    } catch (e) {
      enqueue({ op: "deleteLesson", id });
      return { deleted: true, queued: true };
    }
  }

  async function flushQueue() {
    const queue = read(QUEUE_KEY, []);
    if (!queue.length) return 0;
    const remaining = [];
    for (const item of queue) {
      try {
        if (item.op === "saveLesson") {
          await api("/api/teacher/lessons", {
            method: "POST",
            body: JSON.stringify(item.lesson)
          });
        } else if (item.op === "deleteLesson") {
          await api(`/api/teacher/lessons/${encodeURIComponent(item.id)}`, {
            method: "DELETE"
          });
        }
      } catch (e) {
        remaining.push(item);
      }
    }
    write(QUEUE_KEY, remaining);
    return remaining.length;
  }

  async function getPendingCount() {
    let local = [];
    try { local = await LocalDb.getPending(); } catch (e) {}
    return local.length + read(QUEUE_KEY, []).length;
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