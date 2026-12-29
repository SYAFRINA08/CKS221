// Storybook-style PPDK Teacher Panel controller.
const session = (typeof UserAccess !== "undefined" && UserAccess.requireRole)
  ? UserAccess.requireRole("Teacher")
  : (sessionStorage.getItem("currentRole") === "Teacher" ? { role: "Teacher" } : null);

if (!session) {
  window.location.replace("../user_access/user_access.html");
}

const $ = id => document.getElementById(id);
const ROOT = $("screen-root");

const state = {
  nav: "home",
  students: [],
  lessons: [],
  attempts: [],
  selectedDate: TeacherService.isoDate(),
  calendarMonth: { year: new Date().getFullYear(), month: new Date().getMonth() },
  source: "sample",
  selectedLesson: null,
  selectedStudentId: "Student01",
  selectedQuizTitle: "Count the apples",
  editingLesson: null,
  editingQuestionIndex: 0,
  lessonTab: "today",
  find: "",
  sort: "time",
  studentFilter: "all",
  progressView: "menu",
  studentQuiz: "",
  starQuiz: "",
  history: []
};

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setHero(title, subtitle) {
  $("hero-title").textContent = title;
  $("hero-subtitle").textContent = subtitle;
}

function setActiveNav(name) {
  state.nav = name;
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.nav === name);
  });
}

function speakText(text) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
}

function dateLabel(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function assignedLabel(assigned) {
  if (!assigned || assigned.includes("all")) return "All students";
  return assigned.map(id => state.students.find(s => s.id === id)?.name || id).join(", ");
}

function assignedAvatars(assigned) {
  const list = (!assigned || assigned.includes("all"))
    ? state.students
    : assigned.map(id => state.students.find(s => s.id === id) || { avatar: "🧒", name: id });
  return list.slice(0, 3).map(s => `<span class="avatar-dot">${s.avatar || "🧒"}</span>`).join("");
}

function lessonEmoji(les) {
  if (les.subject === "Numeracy") return "🍎🍎";
  if (les.subject === "Literacy") return "🅰️🅱️🅲";
  if (les.subject === "Social") return "🙂😐🙁";
  return "📘";
}

async function refreshData() {
  const [st, le, at] = await Promise.all([
    TeacherService.getStudents(),
    TeacherService.getLessons(),
    TeacherService.getAttempts()
  ]);
  state.students = st.students;
  state.lessons = le.lessons;
  state.attempts = at.attempts;
  state.source = at.source;
  if (!state.students.find(s => s.id === state.selectedStudentId)) {
    state.selectedStudentId = state.students[0]?.id || "Student01";
  }
  updateSyncChip();
}

async function updateSyncChip() {
  const pending = await TeacherService.getPendingCount();
  const chip = $("sync-pill");
  const live = navigator.onLine && pending === 0 && state.source === "live";
  chip.dataset.state = live ? "online" : "offline";
  chip.textContent = pending ? `Sync (${pending})`
    : !navigator.onLine ? "Offline"
    : { live: "Synced", saved: "Saved copy", sample: "Sample data" }[state.source];
  $("sync-status").textContent = pending
    ? `${pending} pending offline record(s).`
    : state.source === "live" ? "All records synced." : "Not connected to live records.";
}

/* ================= HOME ================= */
function renderHome() {
  setActiveNav("home");
  setHero("Hi, Teacher!", "Let’s create a fun and inclusive learning journey ✨");
  const today = state.lessons.filter(l => l.date === TeacherService.isoDate());
  const { rows, overall } = TeacherService.classSubjectAverages(state.attempts);
  const tile = (go, colour, icon, title, text, count, unit) => `
    <button class="home-tile ${colour}" data-go="${go}">
      <span class="tile-icon" aria-hidden="true">${icon}</span>
      <span class="tile-text"><strong>${title}</strong><span>${text}</span></span>
      <span class="tile-count"><strong>${count}</strong><span>${unit}</span></span>
      <span class="tile-arrow" aria-hidden="true">➜</span>
    </button>`;

  ROOT.innerHTML = `
    <section class="home-grid" aria-label="Main menu">
      ${tile("lessons", "lilac", "📖", "Lessons", "Plan and assign activities", today.length, "today")}
      ${tile("progress", "mint", "📊", "Progress", "See how learners are doing", state.students.length, "learners")}
    </section>
    <section class="dashboard-row">
      <article class="panel-card">
        <div class="panel-head"><h2>📅 Today’s Lessons</h2></div>
        ${today.length
          ? `<div class="today-lessons-grid">${today.map(l => lessonCard(l)).join("")}</div>`
          : `<div class="empty-state"><span aria-hidden="true">🌤️</span><p>No lessons planned for today.</p>
             <button class="btn primary" data-go="lessons">Open lessons</button></div>`}
      </article>
      <article class="panel-card">
        <div class="panel-head"><h2>📈 Class Progress</h2></div>
        <div class="class-progress-body">
          ${donut(rows.length ? overall : null, "Overall")}
          <div class="subject-bars">
            ${rows.map(r => `<div class="subject-meter"><div><span>${escapeHtml(r.subject)}</span><strong>${r.avg}%</strong></div>
              <div class="progress-track"><div class="progress-fill" style="width:${r.avg}%"></div></div></div>`).join("")}
          </div>
        </div>
        <p class="hint">Correct answers ÷ all answers in each subject. Overall is the average of the subjects.</p>
      </article>
    </section>`;
  bindGo();
  bindLessonOpeners();
}

function donut(value, label) {
  const text = value === null ? "-" : value + "%";
  return `<div class="donut-wrap" role="img" aria-label="${label}: ${text}">${buildDonut(value ?? 0)}
    <div class="donut-center"><div><strong>${text}</strong><span>${label}</span></div></div></div>`;
}

function buildDonut(percent) {
  const dash = Math.max(0, Math.min(100, percent));
  return `<svg viewBox="0 0 42 42">
    <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#e5eef8" stroke-width="6"></circle>
    ${dash ? `<circle cx="21" cy="21" r="15.9155" fill="none" stroke="#4fc26b" stroke-width="6" stroke-dasharray="${dash} ${100 - dash}"></circle>` : ""}
  </svg>`;
}

/* ================= LESSONS: today / students / calendar ================= */
function lessonCard(l, showDate = false) {
  const picture = l.image?.startsWith("data:")
    ? `<img src="${escapeHtml(l.image)}" alt="">`
    : `<span>${escapeHtml(l.image || lessonEmoji(l))}</span>`;
  return `
    <div class="mini-lesson-card ${escapeHtml(l.color || "purple")}" data-open-lesson="${escapeHtml(l.id)}" role="button" tabindex="0">
      <span class="time-pill">${showDate ? escapeHtml(dateLabel(l.date)) + " · " : ""}${escapeHtml(l.time)}</span>
      <div class="lesson-illustration">${picture}</div>
      <h3>${escapeHtml(l.subject)}</h3>
      <p>${escapeHtml(l.title)}</p>
      <p class="short-note">${escapeHtml(l.description || "")}</p>
      <div class="assigned-row">
        <span class="avatar-stack">${assignedAvatars(l.assigned)}</span>
        <span>${escapeHtml(assignedLabel(l.assigned))}</span>
      </div>
    </div>`;
}

function tabs(items, active, attr) {
  return items.map(([id, label]) =>
    `<button class="tab ${id === active ? "active" : ""}" aria-pressed="${id === active}" ${attr}="${id}">${label}</button>`
  ).join("");
}

function renderLessons() {
  setActiveNav("lessons");
  setHero("Lessons", "Plan, find and assign learning activities.");
  const tab = state.lessonTab;

  ROOT.innerHTML = `
    <div class="tab-bar no-print">
      ${tabs([["today", "Today"], ["students", "Students"], ["calendar", "Calendar"]], tab, "data-tab")}
      <button class="btn primary" id="btn-new-lesson">＋ New</button>
    </div>
    <section class="panel-card">
      ${tab === "calendar" ? calendarHtml() : `
        <div class="filter-bar no-print">
          ${tab === "students" ? `<label>Student
            <select id="lesson-student">
              <option value="all">All students</option>
              ${state.students.map(s => `<option value="${escapeHtml(s.id)}" ${state.studentFilter === s.id ? "selected" : ""}>${escapeHtml(s.name)}</option>`).join("")}
            </select></label>` : ""}
          <label>Find <input id="lesson-find" type="search" placeholder="Title or subject" value="${escapeHtml(state.find)}"></label>
          <label>Sort
            <select id="lesson-sort">
              ${[["time", "Time"], ["subject", "Subject"], ["title", "Title"]].map(([v, t]) => `<option value="${v}" ${state.sort === v ? "selected" : ""}>${t}</option>`).join("")}
            </select></label>
        </div>
        <h2>${tab === "today" ? "Today, " + dateLabel(TeacherService.isoDate()) : "Lessons by student"}</h2>
        <div class="today-lessons-grid" id="lesson-list"></div>`}
    </section>`;

  ROOT.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { state.lessonTab = b.dataset.tab; renderLessons(); });
  $("btn-new-lesson").onclick = openNewLesson;
  if (tab === "calendar") return bindCalendar();

  if ($("lesson-student")) $("lesson-student").onchange = e => { state.studentFilter = e.target.value; renderLessonList(); };
  $("lesson-find").oninput = e => { state.find = e.target.value; renderLessonList(); };
  $("lesson-sort").onchange = e => { state.sort = e.target.value; renderLessonList(); };
  renderLessonList();
}

function renderLessonList() {
  const tab = state.lessonTab;
  const list = TeacherService.filterLessons(state.lessons, {
    date: tab === "today" ? TeacherService.isoDate() : null,
    studentId: tab === "students" ? state.studentFilter : "all",
    query: state.find,
    sort: state.sort
  });
  $("lesson-list").innerHTML = list.map(l => lessonCard(l, tab === "students")).join("") || "<p>No lessons found.</p>";
  bindLessonOpeners();
}

function calendarHtml() {
  const { year, month } = state.calendarMonth;
  const days = new Date(year, month + 1, 0).getDate();
  const cells = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => `<div class="cal-dow">${d}</div>`);
  for (let i = 0; i < new Date(year, month, 1).getDay(); i++) cells.push("<div></div>");
  for (let d = 1; d <= days; d++) {
    const iso = TeacherService.isoDate(new Date(year, month, d));
    const has = state.lessons.some(l => l.date === iso);
    cells.push(`<button class="cal-day ${has ? "has-lessons" : ""} ${state.selectedDate === iso ? "selected" : ""} ${iso === TeacherService.isoDate() ? "today" : ""}"
      data-cal-date="${iso}" aria-label="${dateLabel(iso)}${has ? ", has lessons" : ""}">${d}</button>`);
  }
  const dayLessons = TeacherService.filterLessons(state.lessons, { date: state.selectedDate });
  return `
    <div class="calendar-layout">
      <div class="calendar-box">
        <div class="calendar-header">
          <button class="icon-btn" id="cal-prev" aria-label="Previous month">‹</button>
          <input type="month" id="cal-month" aria-label="Choose month" value="${year}-${String(month + 1).padStart(2, "0")}">
          <button class="icon-btn" id="cal-next" aria-label="Next month">›</button>
        </div>
        <div class="calendar-grid">${cells.join("")}</div>
        <p class="hint">Yellow day = has lessons. Choose a day to list them.</p>
      </div>
      <div>
        <h3>Lessons on ${dateLabel(state.selectedDate)}</h3>
        <div class="day-lessons-list">
          ${dayLessons.map(l => `
            <div class="day-lesson-item" data-open-lesson="${escapeHtml(l.id)}" role="button" tabindex="0">
              <span class="time-badge">${escapeHtml(l.time)}</span>
              <div><strong>${escapeHtml(l.subject)}: ${escapeHtml(l.title)}</strong><span>${escapeHtml(assignedLabel(l.assigned))}</span></div>
            </div>`).join("") || "<p>No lessons on this day.</p>"}
        </div>
      </div>
    </div>`;
}

function bindCalendar() {
  const show = (year, month) => { state.calendarMonth = { year, month }; renderLessons(); };
  const step = delta => {
    const d = new Date(state.calendarMonth.year, state.calendarMonth.month + delta, 1);
    show(d.getFullYear(), d.getMonth());
  };
  $("cal-prev").onclick = () => step(-1);
  $("cal-next").onclick = () => step(1);
  $("cal-month").onchange = e => {
    const [year, month] = e.target.value.split("-").map(Number);
    if (year && month) show(year, month - 1);
  };
  ROOT.querySelectorAll("[data-cal-date]").forEach(b => b.onclick = () => { state.selectedDate = b.dataset.calDate; renderLessons(); });
  bindLessonOpeners();
}

/* ================= PROGRESS: menu / student / class ================= */
function renderProgress() {
  setActiveNav("progress");
  if (state.progressView === "student") return renderStudentDashboard();
  if (state.progressView === "class") return renderClassDashboard();
  setHero("Progress", "Look at one student or the whole class.");
  ROOT.innerHTML = `
    <section class="home-grid">
      <button class="quick-card big" data-view="student">
        <span class="quick-ico pink" aria-hidden="true">🧒</span>
        <div><strong>Student</strong><span>One learner’s quizzes and answers</span></div>
      </button>
      <button class="quick-card big" data-view="class">
        <span class="quick-ico blue" aria-hidden="true">👥</span>
        <div><strong>Overall</strong><span>Class averages and top stars</span></div>
      </button>
    </section>`;
  bindViews();
}

function bindViews() {
  ROOT.querySelectorAll("[data-view]").forEach(b => b.onclick = () => { state.progressView = b.dataset.view; renderProgress(); });
}
const progressTabs = () => `<div class="tab-bar no-print">${tabs([["student", "Student"], ["class", "Overall"]], state.progressView, "data-view")}</div>`;

function renderStudentDashboard() {
  const student = state.students.find(s => s.id === state.selectedStudentId);
  setHero(student ? student.name + "’s progress" : "Student progress", "Type or pick a name, then choose a quiz.");
  const attempts = state.attempts.filter(a => a.childId === state.selectedStudentId);
  const sum = TeacherService.summariseStudent(attempts);
  const quizzes = TeacherService.studentQuizzes(attempts);
  const quiz = quizzes.find(q => q.title === state.studentQuiz) || quizzes[0];

  ROOT.innerHTML = `
    ${progressTabs()}
    <section class="panel-card">
      <div class="filter-bar no-print">
        <label>Student
          <input id="student-pick" list="student-names" placeholder="Type or pick a name" value="${escapeHtml(student?.name || "")}">
          <datalist id="student-names">${state.students.map(s => `<option value="${escapeHtml(s.name)}"></option>`).join("")}</datalist>
        </label>
      </div>
      <div class="kpi-row">
        <div class="subject-row"><span>Time</span><strong>${sum.minutes === null ? "-" : sum.minutes + " min"}</strong></div>
        <div class="subject-row"><span>Accuracy</span><strong>${attempts.length ? sum.accuracy + "%" : "-"}</strong></div>
        <div class="subject-row"><span>Points</span><strong>${sum.points ?? "-"}</strong></div>
      </div>
    </section>
    ${quiz ? `
    <section class="dashboard-row">
      <article class="panel-card">
        <h2>All quizzes</h2>
        <div class="quiz-bars">
          ${quizzes.map(q => `
            <button class="quiz-bar ${q.title === quiz.title ? "active" : ""}" data-student-quiz="${escapeHtml(q.title)}" aria-pressed="${q.title === quiz.title}">
              <strong>${q.accuracy}%</strong>
              <span class="bar" style="height:${Math.max(4, q.accuracy)}px"></span>
              <span>${escapeHtml(q.title)}</span>
            </button>`).join("")}
        </div>
      </article>
      <article class="panel-card">
        <h2>Quiz name: ${escapeHtml(quiz.title)}</h2>
        <div class="kpi-row">
          <div class="subject-row"><span>Right</span><strong class="result-good">${quiz.right}</strong></div>
          <div class="subject-row"><span>Wrong</span><strong class="result-gentle">${quiz.wrong}</strong></div>
        </div>
        <p>Minutes: ${quiz.minutes ?? "-"} · Points: ${quiz.points ?? "-"}</p>
        <p class="hint">Latest try on ${new Date(quiz.timestamp).toLocaleDateString("en-GB")}.</p>
      </article>
    </section>
    <section class="panel-card">
      <h2>Student’s answers</h2>
      <table class="ppdk-table">
        <thead><tr><th>No</th><th>Question</th><th>Result</th></tr></thead>
        <tbody>${quiz.answers.map((a, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(a.question)}</td>
          <td class="${a.correct ? "result-good" : "result-gentle"}">${a.correct ? "Correct" : "Wrong"}</td></tr>`).join("")
          || `<tr><td colspan="3">No answers recorded for this quiz.</td></tr>`}</tbody>
      </table>
      <div class="form-actions no-print">
        <button class="btn" id="export-student-csv">Download CSV</button>
        <button class="btn" id="print-btn">Print</button>
      </div>
    </section>` : `<section class="panel-card"><p>No quiz records for this student yet.</p></section>`}`;

  bindViews();
  $("student-pick").onchange = e => {
    const typed = e.target.value.trim().toLowerCase();
    const found = state.students.find(s => s.name.toLowerCase() === typed)
      || (typed && state.students.find(s => s.name.toLowerCase().startsWith(typed)));
    if (!found) { $("status").textContent = "No student with that name."; e.target.value = ""; return; }
    state.selectedStudentId = found.id;
    renderStudentDashboard();
  };
  ROOT.querySelectorAll("[data-student-quiz]").forEach(b => b.onclick = () => { state.studentQuiz = b.dataset.studentQuiz; renderStudentDashboard(); });
  if (!quiz) return;
  $("export-student-csv").onclick = () => downloadBlob(TeacherService.toCsv([
    ["Quiz", "No", "Question", "Result"],
    ...quiz.answers.map((a, i) => [quiz.title, i + 1, a.question, a.correct ? "Correct" : "Wrong"])
  ]), `${student?.name || "student"}_answers.csv`);
  $("print-btn").onclick = () => window.print();
}

function renderClassDashboard() {
  setHero("Class progress", "Correct and wrong answers for every quiz.");
  const averages = TeacherService.classQuizAverages(state.attempts);
  const titles = averages.map(q => q.title);
  if (!titles.includes(state.selectedQuizTitle)) state.selectedQuizTitle = titles[0] || "";
  if (!titles.includes(state.starQuiz)) state.starQuiz = "";
  const stats = TeacherService.classQuestionStats(state.attempts, state.selectedQuizTitle);
  const stars = TeacherService.topStars(state.attempts, state.starQuiz);

  ROOT.innerHTML = `
    ${progressTabs()}
    <section class="dashboard-row">
      <article class="panel-card">
        <h2>Correct and wrong for each quiz</h2>
        <p class="legend"><span class="key good"></span>Correct <span class="key bad"></span>Wrong</p>
        <div class="quiz-chart">
          ${averages.map(q => {
            const total = q.correct + q.mistakes || 1;
            return `
              <button class="quiz-row ${q.title === state.selectedQuizTitle ? "active" : ""}" data-quiz-title="${escapeHtml(q.title)}" aria-pressed="${q.title === state.selectedQuizTitle}">
                <span class="pie" role="img" aria-label="${Math.round(q.correct / total * 100)}% correct" style="--right:${q.correct / total * 100}%"></span>
                <span class="quiz-name">${escapeHtml(q.title)}${q.hardest ? " (hardest)" : ""}</span>
                <span class="quiz-numbers">✓ ${q.correct} correct · ✕ ${q.mistakes} wrong</span>
              </button>`;
          }).join("") || "<p>No quiz results yet.</p>"}
        </div>
        <p class="hint">Choose a quiz to see each question.</p>
      </article>

      <article class="panel-card">
        <div class="panel-head">
          <h2>⭐ Top stars</h2>
          <select id="star-quiz" class="btn" aria-label="Stars for">
            <option value="">Total</option>
            ${titles.map(t => `<option ${t === state.starQuiz ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}
          </select>
        </div>
        <div class="subject-bars">
          ${stars.map((s, i) => `<div class="subject-row star-${i % 3}"><span>${i + 1}. ${escapeHtml(state.students.find(x => x.id === s.id)?.name || s.id)}</span><strong>${s.score}</strong></div>`).join("") || "<p>No scores yet.</p>"}
        </div>
      </article>
    </section>
    <section class="panel-card">
      <h2>Results per question: ${escapeHtml(state.selectedQuizTitle || "-")}</h2>
      <table class="ppdk-table">
        <thead><tr><th>No</th><th>Question</th><th>Students correct</th><th>Students wrong</th></tr></thead>
        <tbody>${stats.map(r => `<tr><td>${r.no}</td><td>${escapeHtml(r.question)}</td><td class="result-good">${r.correct}</td><td class="result-gentle">${r.wrong}</td></tr>`).join("")
          || `<tr><td colspan="4">No question data yet.</td></tr>`}</tbody>
      </table>
    </section>`;

  bindViews();
  ROOT.querySelectorAll("[data-quiz-title]").forEach(b => b.onclick = () => { state.selectedQuizTitle = b.dataset.quizTitle; renderClassDashboard(); });
  $("star-quiz").onchange = e => { state.starQuiz = e.target.value; renderClassDashboard(); };
}

/* ================= LESSON DETAILS ================= */
function renderLessonDetails() {
  setHero("Lesson Details", "Review or edit an activity before assigning it.");
  const l = state.selectedLesson;
  if (!l) return renderHome();

  ROOT.innerHTML = `
    <section class="form-card">
      <div class="panel-head">
        <h2>Lesson Details</h2>
        <button class="btn primary" id="edit-lesson-btn">✎ Edit</button>
      </div>
      <div class="form-grid">
        <div class="upload-box">
          ${l.image?.startsWith("data:") ? `<img src="${l.image}" alt="">` : `<span style="font-size:4rem;">${escapeHtml(l.image || lessonEmoji(l))}</span>`}
        </div>
        <div>
          <div style="display:flex;gap:8px;margin-bottom:10px;">
            <span class="time-pill" style="background:var(--purple);">${escapeHtml(l.time)}</span>
            <span class="time-pill" style="background:var(--green);">${escapeHtml(l.subject)}</span>
          </div>
          <h3 style="margin:0 0 8px;">${escapeHtml(l.title)}</h3>
          <p style="margin:0 0 8px;font-weight:800;">For: ${escapeHtml(assignedLabel(l.assigned))}</p>
          <p style="margin:0;color:var(--muted);font-weight:700;">Description: ${escapeHtml(l.description || "No description")}</p>
          <p style="margin-top:10px;color:var(--muted);font-weight:700;">Questions: ${(l.questions || []).length}</p>
        </div>
      </div>
      <div class="form-actions">
        <button class="btn" id="delete-lesson-btn">Delete</button>
        <button class="btn primary" id="back-to-lessons-btn">Back to Lessons</button>
      </div>
    </section>
  `;

  $("edit-lesson-btn").onclick = () => {
    state.editingLesson = JSON.parse(JSON.stringify(l));
    renderCreateLesson();
  };
  $("delete-lesson-btn").onclick = async e => {
    const button = e.currentTarget;
    if (!button.dataset.sure) {
      button.dataset.sure = "yes";
      button.textContent = "Press again to delete";
      return;
    }
    await TeacherService.deleteLesson(l.id);
    await refreshData();
    renderLessons();
  };
  $("back-to-lessons-btn").onclick = () => renderLessons();
}

/* ================= CREATE / EDIT LESSON ================= */
function openNewLesson() {
  state.editingLesson = {
    id: "les-" + Date.now(),
    title: "",
    subject: "Numeracy",
    time: "09:00",
    date: state.selectedDate,
    description: "",
    assigned: ["all"],
    image: "",
    color: "purple",
    questions: []
  };
  renderCreateLesson();
}

function renderCreateLesson() {
  const isEdit = state.lessons.some(l => l.id === state.editingLesson?.id);
  setHero(isEdit ? "Edit Lesson" : "Create New Lesson", "Build an activity and add questions for your learners.");
  const les = state.editingLesson;
  if (!les) return renderLessons();

  ROOT.innerHTML = `
    <section class="form-card">
      <div class="panel-head">
        <h2>${isEdit ? "Edit Lesson" : "Create New Lesson"}</h2>
      </div>
      <div class="form-grid">
        <div>
          <label class="upload-box" for="lesson-image-input" style="display:grid;">
            ${les.image?.startsWith("data:")
              ? `<div><img src="${escapeHtml(les.image)}" alt="Subject picture"><div class="hint">Tap to change</div></div>`
              : `<div><div style="font-size:2rem;">🖼️</div><strong>Tap to upload subject picture</strong><div class="hint">PNG / JPG / SVG, under 300 KB</div></div>`}
            <input id="lesson-image-input" type="file" accept="image/*" hidden>
          </label>
        </div>

        <div>
          <div class="field">
            <label for="les-date">Date</label>
            <input id="les-date" type="date" value="${escapeHtml(les.date)}">
          </div>
          <div class="field">
            <label for="les-time">Time</label>
            <input id="les-time" type="time" value="${escapeHtml(les.time)}">
          </div>
          <div class="field">
            <label for="les-subject">Subject Name</label>
            <select id="les-subject">
              ${["Numeracy","Literacy","Social","Cognitive","Communication"].map(s =>
                `<option ${les.subject === s ? "selected" : ""}>${s}</option>`
              ).join("")}
            </select>
          </div>
          <div class="field">
            <label for="les-title">Title</label>
            <input id="les-title" placeholder="e.g. Count the apples" value="${escapeHtml(les.title)}">
          </div>
          <div class="field">
            <label for="les-desc">Description</label>
            <textarea id="les-desc" placeholder="Add lesson description...">${escapeHtml(les.description)}</textarea>
          </div>
        </div>
      </div>

      <fieldset class="who">
        <legend>Who will do it?</legend>
        <div class="who-mode">
          <label><input type="radio" name="who-mode" value="all" ${les.assigned?.includes("all") ? "checked" : ""}> <span>All students (${state.students.length})</span></label>
          <label><input type="radio" name="who-mode" value="some" ${les.assigned?.includes("all") ? "" : "checked"}> <span>Choose students</span></label>
        </div>
        <div id="who-picker" ${les.assigned?.includes("all") ? "hidden" : ""}>
          <div class="who-tools">
            <input id="who-search" type="search" placeholder="Search a name" aria-label="Search students">
            <button type="button" class="btn" id="who-shown">Tick all shown</button>
            <button type="button" class="btn" id="who-clear">Clear</button>
            <strong id="who-count" role="status"></strong>
          </div>
          <div class="who-list">
            ${state.students.map(s => `<label class="who-chip"><input type="checkbox" name="who" value="${escapeHtml(s.id)}"
              ${les.assigned?.includes(s.id) ? "checked" : ""}> <span>${escapeHtml(s.name)}</span></label>`).join("")}
          </div>
        </div>
      </fieldset>

      <div>
        <div class="panel-head">
          <h3 style="margin:0;">Questions (${(les.questions || []).length})</h3>
          <button class="btn green" id="add-question-btn">＋ Add question</button>
        </div>
        <div class="answer-list">
          ${(les.questions || []).map((q, i) => `
            <div class="answer-pill" data-edit-q="${i}" style="cursor:pointer;">
              <strong>Q${i + 1}:</strong>
              <span>${escapeHtml(q.text || "Untitled question")}</span>
              <span style="margin-left:auto;color:var(--muted);font-size:0.8rem;">Correct: ${escapeHtml(q.answers?.find(a => a.correct)?.text || "not set")}</span>
            </div>
          `).join("") || `<p style="color:var(--muted);font-weight:700;">No questions yet. Click “Add question”.</p>`}
        </div>
      </div>

      <p id="form-message" class="form-message" role="alert"></p>
      <div class="form-actions">
        <button class="btn" id="cancel-lesson-btn">Cancel</button>
        <button class="btn primary" id="save-lesson-btn">${isEdit ? "Save Changes" : "Create Lesson"}</button>
      </div>
    </section>
  `;

  $("lesson-image-input").onchange = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMAGE) return showFormMessage("Picture is too big. Use one under 300 KB.");
    const reader = new FileReader();
    reader.onload = () => { syncLessonForm(); les.image = reader.result; renderCreateLesson(); };
    reader.readAsDataURL(file);
  };
  bindStudentPicker();

  $("add-question-btn").onclick = () => {
    syncLessonForm();
    state.editingQuestionIndex = les.questions.length;
    les.questions.push({
      id: "q" + Date.now(),
      text: "",
      isNew: true,
      answers: [{ text: "", correct: true }, { text: "", correct: false }]
    });
    renderNewQuestion();
  };

  ROOT.querySelectorAll("[data-edit-q]").forEach(el => {
    el.onclick = () => {
      syncLessonForm();
      state.editingQuestionIndex = Number(el.dataset.editQ);
      renderNewQuestion();
    };
  });

  $("cancel-lesson-btn").onclick = () => renderLessons();
  $("save-lesson-btn").onclick = async () => {
    syncLessonForm();
    if (!les.title.trim()) {
      showFormMessage("Please add a lesson title.");
      return;
    }
    if (!les.assigned.length) {
      showFormMessage("Tick at least one student.");
      return;
    }
    const res = await TeacherService.saveLesson(les);
    await refreshData();
    $("status").textContent = res.queued
      ? "Lesson saved locally; will sync when online."
      : "Lesson saved.";
    renderLessons();
  };
}

function syncLessonForm() {
  const les = state.editingLesson;
  if (!les) return;
  if ($("les-time")) les.time = $("les-time").value;
  if ($("les-subject")) les.subject = $("les-subject").value;
  if ($("les-title")) les.title = $("les-title").value;
  if ($("les-desc")) les.description = $("les-desc").value;
  if ($("les-date")) les.date = $("les-date").value || les.date;
  const mode = ROOT.querySelector('input[name="who-mode"]:checked');
  if (mode) les.assigned = mode.value === "all" ? ["all"]
    : [...ROOT.querySelectorAll('input[name="who"]:checked')].map(c => c.value);
}

// Search and tick students; works for a large class
function bindStudentPicker() {
  const boxes = [...ROOT.querySelectorAll('input[name="who"]')];
  const shown = () => boxes.filter(b => !b.parentElement.hidden);
  const count = () => $("who-count").textContent = `${boxes.filter(b => b.checked).length} of ${boxes.length} chosen`;
  ROOT.querySelectorAll('input[name="who-mode"]').forEach(r => r.onchange = () => $("who-picker").hidden = r.value === "all");
  $("who-search").oninput = e => {
    const q = e.target.value.trim().toLowerCase();
    boxes.forEach(b => b.parentElement.hidden = !b.parentElement.textContent.trim().toLowerCase().includes(q));
  };
  $("who-shown").onclick = () => { shown().forEach(b => b.checked = true); count(); };
  $("who-clear").onclick = () => { boxes.forEach(b => b.checked = false); count(); };
  boxes.forEach(b => b.onchange = count);
  count();
}

/* ================= NEW QUESTION ================= */
function renderNewQuestion() {
  setHero("New Question", "Type or add a picture, then tick the correct answer.");
  const les = state.editingLesson;
  const idx = state.editingQuestionIndex ?? 0;
  const q = les?.questions?.[idx];
  if (!q) return renderCreateLesson();

  ROOT.innerHTML = `
    <section class="form-card">
      <div class="panel-head">
        <h2>New Question</h2>
      </div>
      <div class="question-builder">
        <div class="q-picture">
          ${q.image ? `<img src="${escapeHtml(q.image)}" alt="Question picture">` : `<span aria-hidden="true">⭐</span>`}
          <label class="btn">Add picture<input id="q-image" type="file" accept="image/*" hidden></label>
        </div>
        <div>
          <div class="field">
            <label for="q-text">Question</label>
            <input id="q-text" class="question-box" value="${escapeHtml(q.text)}" placeholder="4 × 9 = ?">
          </div>
        </div>
        <div class="answer-list">
          <p class="answer-help">Type each answer, then press <strong>Mark correct</strong> on the right one. It turns green.</p>
          ${q.answers.map((a, i) => `
            <div class="answer-pill">
              <span class="answer-letter">${String.fromCharCode(65 + i)}</span>
              <input type="text" data-answer-idx="${i}" value="${escapeHtml(a.text)}" placeholder="Answer ${String.fromCharCode(65 + i)}" aria-label="Answer ${String.fromCharCode(65 + i)}">
              <label class="mark"><input type="radio" name="correct-answer" value="${i}" ${a.correct ? "checked" : ""}><span></span></label>
              ${q.answers.length > 2 ? `<button type="button" class="remove-answer" data-remove="${i}" aria-label="Remove answer ${String.fromCharCode(65 + i)}">✕</button>` : ""}
            </div>
          `).join("")}
          <button class="btn" id="add-answer-btn" type="button">＋ Add answer</button>
        </div>
      </div>
      <p id="form-message" class="form-message" role="alert"></p>
      <div class="form-actions">
        <button class="btn" id="cancel-q-btn">Cancel</button>
        <button class="btn primary" id="save-q-btn">Save</button>
      </div>
    </section>
  `;

  $("add-answer-btn").onclick = () => {
    syncQuestionForm();
    q.answers.push({ text: "", correct: false });
    renderNewQuestion();
  };

  $("q-image").onchange = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMAGE) return showFormMessage("Picture is too big. Use one under 300 KB.");
    const reader = new FileReader();
    reader.onload = () => { syncQuestionForm(); q.image = reader.result; renderNewQuestion(); };
    reader.readAsDataURL(file);
  };
  ROOT.querySelectorAll("[data-remove]").forEach(b => b.onclick = () => {
    syncQuestionForm();
    q.answers.splice(Number(b.dataset.remove), 1);
    if (!q.answers.some(a => a.correct)) q.answers[0].correct = true;
    renderNewQuestion();
  });
  $("cancel-q-btn").onclick = () => {
    if (q.isNew) les.questions.splice(idx, 1);
    renderCreateLesson();
  };
  $("save-q-btn").onclick = () => {
    syncQuestionForm();
    if (!q.text.trim() && !q.image) return showFormMessage("Type a question or add a picture.");
    if (q.answers.filter(a => a.text.trim()).length < 2) return showFormMessage("Fill in at least two answers.");
    if (!q.answers.some(a => a.correct && a.text.trim())) return showFormMessage("The ticked answer is empty.");
    q.answers = q.answers.filter(a => a.text.trim());
    delete q.isNew;
    renderCreateLesson();
  };
}

function syncQuestionForm() {
  const les = state.editingLesson;
  const q = les?.questions?.[state.editingQuestionIndex ?? 0];
  if (!q) return;
  q.text = $("q-text")?.value || "";
  const checked = ROOT.querySelector('input[name="correct-answer"]:checked');
  const correctIdx = checked ? Number(checked.value) : 0;
  ROOT.querySelectorAll("[data-answer-idx]").forEach(inp => {
    const i = Number(inp.dataset.answerIdx);
    if (q.answers[i]) {
      q.answers[i].text = inp.value;
      q.answers[i].correct = i === correctIdx;
    }
  });
}

/* ================= SHARED BINDINGS & ROUTER ================= */
function bindLessonOpeners() {
  ROOT.querySelectorAll("[data-open-lesson]").forEach(el => {
    const open = () => {
      const lesson = state.lessons.find(l => l.id === el.dataset.openLesson);
      if (!lesson) return;
      state.selectedLesson = lesson;
      renderLessonDetails();
    };
    el.onclick = open;
    el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } };
  });
}

function bindGo() {
  ROOT.querySelectorAll("[data-go]").forEach(btn => btn.onclick = () => navigate(btn.dataset.go));
}

const MAX_IMAGE = 300 * 1024;
function showFormMessage(text) {
  $("form-message").textContent = text;
}

function navigate(name) {
  if (name === "home") renderHome();
  else if (name === "lessons") renderLessons();
  else if (name === "progress") renderProgress();
}

function downloadBlob(text, filename) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

/* Sidebar nav bindings */
document.querySelectorAll(".nav-item").forEach(btn => {
  btn.onclick = () => {
    if (btn.dataset.nav === "progress") state.progressView = "menu";
    navigate(btn.dataset.nav);
  };
});

$("logout").onclick = () => {
  sessionStorage.clear();
  window.location.replace("../user_access/user_access.html");
};

$("sync-pill").onclick = async () => {
  await TeacherService.flushQueue();
  await refreshData();
  navigate(state.nav);
};

window.addEventListener("online", updateSyncChip);
window.addEventListener("offline", updateSyncChip);

(async function init() {
  await refreshData();
  renderHome();
})();