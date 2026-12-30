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
  source: "empty",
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
  historyQuiz: "",
  historyDays: 0,
  openTries: new Set()
};

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const PHOTOS = {
  Student01: "../user_access/images/ahmad.jpg",
  Student02: "../user_access/images/khadijah.jpeg",
  Student03: "../user_access/images/steve.jpeg"
};
const photo = (id, cls = "face") => `<img class="${cls}" src="${PHOTOS[id] || "../user_access/images/student.png"}" alt="">`;

// avatar: "teacher" (home), a student id (student progress) or nothing
function setHero(title, subtitle, avatar) {
  $("top-root").innerHTML = ""; // only the history page fills this
  $("hero-title").textContent = title;
  $("hero-subtitle").textContent = subtitle;
  $("hero-teacher").hidden = avatar !== "teacher";
  $("hero-photo").hidden = !PHOTOS[avatar];
  if (PHOTOS[avatar]) $("hero-photo").src = PHOTOS[avatar];
}

function setActiveNav(name) {
  const current = { lessons: state.lessonTab, progress: state.progressView }[name];
  document.querySelectorAll(".nav-group").forEach(group => {
    const open = group.dataset.group === name;
    group.querySelector(".nav-item").setAttribute("aria-expanded", open);
    group.querySelector(".sub-nav").hidden = !open;
    group.querySelectorAll("[data-sub]").forEach(b => {
      const here = open && b.dataset.sub === current;
      b.classList.toggle("active", here);
      if (here) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
  });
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
  return list.slice(0, 3).map(s => photo(s.id, "avatar-dot")).join("");
}

function lessonEmoji(les) {
  if (les.subject === "Mathematics") return "🔢";
  if (les.subject === "Language") return "🔤";
  if (les.subject === "Matching") return "🧩";
  if (les.subject === "Shapes and Colours") return "🎨";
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
  $("data-note").hidden = at.source !== "empty" && !le.pending;
  $("data-note").textContent = le.pending
    ? "Some lesson changes are not on the server yet, so students cannot see them. They will be sent when the server is available."
    : "No results yet. They appear after a student finishes an activity.";
  if (!state.students.find(s => s.id === state.selectedStudentId)) {
    state.selectedStudentId = state.students[0]?.id || "Student01";
  }
}

// Lessons students can play now. Same date rule as the Game Engine:
// a lesson stays available from its date onwards.
const activeLessons = () => state.lessons.filter(l => l.date <= TeacherService.isoDate());

/* ================= HOME ================= */
function renderHome() {
  setActiveNav("home");
  setHero("Hi, Teacher!", "Let’s create a fun and inclusive learning journey ✨", "teacher");
  const today = activeLessons();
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
        <blockquote class="quote-note">Correct answers ÷ all answers in each subject. Overall is the average of the subjects.</blockquote>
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
      <button class="btn primary" id="btn-new-lesson">＋ New</button>
    </div>
    <section class="panel-card">
      ${tab === "quizzes" ? quizzesHtml() : tab === "calendar" ? calendarHtml() : `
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

  $("btn-new-lesson").onclick = openNewLesson;
  if (tab === "calendar") return bindCalendar();
  if (tab === "quizzes") return bindQuizzes();

  if ($("lesson-student")) $("lesson-student").onchange = e => { state.studentFilter = e.target.value; renderLessonList(); };
  $("lesson-find").oninput = e => { state.find = e.target.value; renderLessonList(); };
  $("lesson-sort").onchange = e => { state.sort = e.target.value; renderLessonList(); };
  renderLessonList();
}

function renderLessonList() {
  const tab = state.lessonTab;
  const list = TeacherService.filterLessons(tab === "today" ? activeLessons() : state.lessons, {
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
      data-cal-date="${iso}" aria-label="${dateLabel(iso)}${has ? ", has lessons" : ""}">${d}<span class="dots">${has ? "<i></i>" : ""}</span></button>`);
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
        <p class="hint">A dot means the day has lessons. Choose a day to list them.</p>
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
  if (state.progressView === "history") return renderStudentHistory();
  if (state.progressView === "class") return renderClassDashboard();
  setHero("Progress", "Look at one student or the whole class.");
  ROOT.innerHTML = `
    <section class="home-grid">
      <button class="quick-card big" data-view="student">
        <span class="quick-ico pink" aria-hidden="true">🧒</span>
        <div><strong>Student</strong><span>One learner’s quizzes and answers</span></div>
      </button>
      <button class="quick-card big" data-view="history">
        <span class="quick-ico pink" aria-hidden="true">🕘</span>
        <div><strong>Student history</strong><span>Every activity a learner has finished</span></div>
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

function renderStudentDashboard() {
  const student = state.students.find(s => s.id === state.selectedStudentId);
  setHero(student ? student.name + "’s progress" : "Student progress", "Search or choose a student, then choose a quiz.", student?.id);
  const attempts = state.attempts.filter(a => a.childId === state.selectedStudentId);
  const sum = TeacherService.summariseStudent(attempts);
  const quizzes = TeacherService.studentQuizzes(attempts);
  const quiz = quizzes.find(q => q.title === state.studentQuiz) || quizzes[0]; // one quiz at a time
  const average = quizzes.length ? Math.round(quizzes.reduce((t, q) => t + q.accuracy, 0) / quizzes.length) : null;
  const answers = quiz ? quiz.answers : [];

  ROOT.innerHTML = `
    ${printHeading(`${student?.name || "Student"} – progress report`, quiz ? `Quiz: ${quiz.title}` : "No quiz records")}
    <section class="panel-card">
      ${studentPicker()}
      <div class="stat-row">
        <div class="stat"><span>Time</span><strong>${sum.minutes === null ? "-" : sum.minutes + " min"}</strong></div>
        <div class="stat"><span>Average accuracy</span><strong>${average === null ? "-" : average + "%"}</strong></div>
        <div class="stat"><span>Points</span><strong>${sum.points ?? "-"}</strong></div>
      </div>
    </section>
    ${quizzes.length ? `
    <section class="dashboard-row">
      <article class="panel-card">
        <div class="panel-head">
          <h2>Quiz accuracy</h2>
          <select id="student-quiz" class="btn no-print" aria-label="Show accuracy for">
            ${quizzes.map(q => `<option value="${escapeHtml(q.title)}" ${quiz === q ? "selected" : ""}>${escapeHtml(q.title)}</option>`).join("")}
          </select>
        </div>
        <div class="student-pie">
          <span class="pie" role="img" aria-label="${quiz.accuracy}% accuracy" style="--right:${quiz.accuracy}%"></span>
          <strong>${quiz.accuracy}%</strong>
          <p class="legend"><span class="key good"></span>Correct <span class="key bad"></span>Wrong</p>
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
        <tbody>${answers.map((a, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(a.question)}</td>
          <td class="${a.correct ? "result-good" : "result-gentle"}">${a.correct ? "Correct" : "Wrong"}</td></tr>`).join("")
          || `<tr><td colspan="3">No answers recorded.</td></tr>`}</tbody>
      </table>
      <div class="form-actions no-print">
        <button class="btn" id="export-student-csv">Download CSV</button>
        <button class="btn" id="print-btn">Print</button>
      </div>
    </section>` : `<section class="panel-card"><p>No quiz records for this student yet.</p></section>`}`;

  bindViews();
  bindStudentSearch(renderStudentDashboard);
  if (!quizzes.length) return;
  $("student-quiz").onchange = e => { state.studentQuiz = e.target.value; renderStudentDashboard(); };
  $("export-student-csv").onclick = () => downloadBlob(TeacherService.toCsv([
    ["Student", "Date", "Quiz", "No", "Question", "Result"],
    ...answers.map((a, i) => [student?.name || "", TeacherService.isoDate(new Date(quiz.timestamp)),
      quiz.title, i + 1, a.question, a.correct ? "Correct" : "Wrong"])
  ]), fileName(student?.name, "answers"));
  $("print-btn").onclick = () => window.print();
}

/* ================= PROGRESS: student history ================= */
const PERIODS = [[0, "All time"], [1, "Today"], [7, "Last 7 days"], [30, "Last 30 days"]];

function studentPicker() {
  return `
      <div class="filter-bar no-print">
        <label>Search student
          <input id="student-search" type="search" placeholder="Type a name" autocomplete="off">
        </label>
      </div>
      <div class="student-list no-print">
        ${state.students.map(s => `<button type="button" class="student-choice ${s.id === state.selectedStudentId ? "active" : ""}" data-pick="${escapeHtml(s.id)}" aria-pressed="${s.id === state.selectedStudentId}">
          ${photo(s.id)}<span>${escapeHtml(s.name)}</span></button>`).join("")}
      </div>
      <p id="no-student" role="status" hidden>No student with that name.</p>`;
}

function bindStudentSearch(redraw) {
  const choices = [...document.querySelectorAll("[data-pick]")];
  const pick = id => {
    state.selectedStudentId = id;
    state.studentQuiz = "";
    state.historyQuiz = "";
    redraw();
  };
  choices.forEach(b => b.onclick = () => pick(b.dataset.pick));
  $("student-search").oninput = e => {
    const typed = e.target.value.trim().toLowerCase();
    choices.forEach(b => b.hidden = !b.textContent.trim().toLowerCase().includes(typed));
    $("no-student").hidden = choices.some(b => !b.hidden);
  };
  $("student-search").onkeydown = e => {
    const first = choices.find(b => !b.hidden);
    if (e.key === "Enter" && first) pick(first.dataset.pick);
  };
}

// Shown on paper only, so a printed report says who and when
function printHeading(title, detail) {
  return `<div class="print-only print-heading"><h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(detail)} · Printed on ${dateLabel(TeacherService.isoDate())}</p></div>`;
}

const fileName = (name, what) =>
  `${(name || "student").replace(/[^\p{L}\p{N}]+/gu, "_")}_${what}_${TeacherService.isoDate()}.csv`;

function renderStudentHistory() {
  const student = state.students.find(s => s.id === state.selectedStudentId);
  const name = student?.name || "Student";
  setHero(name + "’s history", "Every activity this student has finished, newest first.", student?.id);
  const attempts = state.attempts.filter(a => a.childId === state.selectedStudentId);
  const titles = [...new Set(TeacherService.studentHistory(attempts).map(r => r.title))].sort();
  if (!titles.includes(state.historyQuiz)) state.historyQuiz = "";
  const rows = TeacherService.studentHistory(attempts, { quiz: state.historyQuiz, days: state.historyDays });
  const total = key => rows.reduce((n, r) => n + (r[key] || 0), 0);
  const right = total("right"), wrong = total("wrong");
  const period = PERIODS.find(([d]) => d === state.historyDays)[1];
  const day = r => dateLabel(TeacherService.isoDate(new Date(r.timestamp)));
  const recent = rows.slice(0, 10).reverse(); // oldest to newest, left to right

  $("top-root").innerHTML = `<section class="panel-card" aria-label="Choose a student">${studentPicker()}</section>`;
  ROOT.innerHTML = `
    ${printHeading(`${name} – learning history`, `${state.historyQuiz || "All activities"} · ${period}`)}
    <section class="panel-card">
      ${titles.length ? `<div class="filter-bar no-print">
        <label>Activity
          <select id="history-quiz">
            <option value="">All activities</option>
            ${titles.map(t => `<option value="${escapeHtml(t)}" ${t === state.historyQuiz ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}
          </select>
        </label>
        <label>Period
          <select id="history-days">
            ${PERIODS.map(([d, t]) => `<option value="${d}" ${d === state.historyDays ? "selected" : ""}>${t}</option>`).join("")}
          </select>
        </label>
      </div>` : ""}
      <div class="stat-row history-stats">
        <div class="stat"><span>Activities done</span><strong>${rows.length}</strong></div>
        <div class="stat"><span>Accuracy</span><strong>${right + wrong ? TeacherService.accuracy(right, wrong) + "%" : "-"}</strong></div>
        <div class="stat"><span>Mistakes</span><strong>${rows.length ? wrong : "-"}</strong></div>
        <div class="stat"><span>Time spent</span><strong>${TeacherService.durationLabel(total("seconds"))}</strong></div>
        <div class="stat"><span>Points</span><strong>${rows.some(r => r.points !== null) ? total("points") : "-"}</strong></div>
      </div>
    </section>
    ${!rows.length ? `<section class="panel-card"><p>${titles.length ? "No activities match these filters." : "No activities finished yet."}</p></section>` : `
    ${recent.length > 1 ? `<section class="panel-card">
      <h2>Accuracy over time</h2>
      <p class="hint">${rows.length > 10 ? "The 10 newest tries" : "All tries shown below"}, oldest on the left.</p>
      <ol class="history-chart">
        ${recent.map(r => `<li>
          <strong>${r.accuracy}%</strong>
          <span class="history-plot" aria-hidden="true"><span class="history-bar" style="height:${Math.max(r.accuracy, 2)}%"></span></span>
          <span class="history-name">${escapeHtml(r.title)}</span>
          <small>${new Date(r.timestamp).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</small>
        </li>`).join("")}
      </ol>
    </section>` : ""}
    <section class="panel-card">
      <h2>Activity history</h2>
      <div class="table-scroll"><table class="ppdk-table history-table">
        <thead><tr><th>Date</th><th>Activity</th><th>Score</th><th>Mistakes</th><th>Accuracy</th><th>Time spent</th><th>Points</th><th class="no-print">Answers</th></tr></thead>
        <tbody>${rows.map(r => `<tr>
          <td>${day(r)}<br><small>${TeacherService.timeOf(r.timestamp)}</small></td>
          <td><strong>${escapeHtml(r.title)}</strong><br><small>${escapeHtml(r.subject)}</small></td>
          <td>${r.right} / ${r.total}</td>
          <td>${r.wrong}</td>
          <td>${r.accuracy}%</td>
          <td>${TeacherService.durationLabel(r.seconds)}</td>
          <td>${r.points ?? "-"}</td>
          <td class="no-print">${r.answers.length ? `<details data-try="${escapeHtml(r.id)}" ${state.openTries.has(String(r.id)) ? "open" : ""}><summary>View</summary>
            <ol>${r.answers.map(a => `<li>${escapeHtml(a.question)}<br><span class="${a.correct ? "result-good" : "result-gentle"}">${a.correct ? "Correct" : "Wrong"}</span></li>`).join("")}</ol></details>` : "-"}</td>
        </tr>`).join("")}</tbody>
      </table></div>
      <div class="form-actions no-print">
        <button class="btn" id="export-history-csv">Download CSV</button>
        <button class="btn" id="print-btn">Print</button>
      </div>
    </section>`}`;

  bindStudentSearch(renderStudentHistory);
  if ($("history-quiz")) {
    $("history-quiz").onchange = e => { state.historyQuiz = e.target.value; renderStudentHistory(); $("history-quiz").focus(); };
    $("history-days").onchange = e => { state.historyDays = Number(e.target.value); renderStudentHistory(); $("history-days").focus(); };
  }
  if (!rows.length) return;
  // keep opened answers open when the page refreshes itself
  ROOT.querySelectorAll("[data-try]").forEach(d => d.ontoggle = () =>
    state.openTries[d.open ? "add" : "delete"](d.dataset.try));
  $("export-history-csv").onclick = () =>
    downloadBlob(TeacherService.toCsv(TeacherService.historyCsvRows(name, rows)), fileName(name, "history"));
  $("print-btn").onclick = () => window.print();
}

// Overall page: the small menu under Download CSV
function showCsvChoices(open) {
  if (!$("csv-choices")) return;
  $("csv-choices").hidden = !open;
  $("csv-btn").setAttribute("aria-expanded", open);
}
document.addEventListener("click", e => { if (!e.target.closest(".csv-menu")) showCsvChoices(false); });
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || !$("csv-choices") || $("csv-choices").hidden) return;
  showCsvChoices(false);
  $("csv-btn").focus();
});

function renderClassDashboard() {
  setHero("Class progress", "Right and wrong answers for each quiz, and the class leaderboard.");
  const titles = TeacherService.classQuizAverages(state.attempts).map(q => q.title);
  if (!titles.includes(state.selectedQuizTitle)) state.selectedQuizTitle = titles[0] || "";
  if (!titles.includes(state.starQuiz)) state.starQuiz = "";
  const stats = TeacherService.classQuestionStats(state.attempts, state.selectedQuizTitle);
  const right = stats.reduce((n, r) => n + r.correct, 0);
  const wrong = stats.reduce((n, r) => n + r.wrong, 0);
  const pct = right + wrong ? Math.round(right / (right + wrong) * 100) : 0;

  const scores = TeacherService.topStars(state.attempts, state.starQuiz);
  const board = state.students.map(s => {
    const mine = state.attempts.filter(a => a.childId === s.id && (!state.starQuiz || (a.title || a.activityId) === state.starQuiz));
    return { ...s, ...TeacherService.summariseStudent(mine), stars: scores.find(x => x.id === s.id)?.score || 0 };
  }).sort((a, b) => b.stars - a.stars || b.accuracy - a.accuracy);

  ROOT.innerHTML = `
    ${printHeading("Class progress report", `Quiz results: ${state.selectedQuizTitle || "none yet"} · Leaderboard: ${state.starQuiz || "All quizzes"}`)}
    <section class="dashboard-row">
      <article class="panel-card">
        <div class="panel-head">
          <h2>Quiz results</h2>
          <select id="quiz-select" class="no-print" aria-label="Choose quiz">
            ${titles.map(t => `<option ${t === state.selectedQuizTitle ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}
          </select>
        </div>
        <div class="class-progress-body">
          <div class="class-pie" role="img" aria-label="${right} right, ${wrong} wrong"
               style="background:${right + wrong ? `conic-gradient(#2563eb 0 ${pct}%, #dc2626 ${pct}% 100%)` : "var(--border)"}"></div>
          <div class="subject-bars">
            <div class="subject-row"><span><span class="dot" style="background:#2563eb"></span>Right</span><strong>${right} (${pct}%)</strong></div>
            <div class="subject-row"><span><span class="dot" style="background:#dc2626"></span>Wrong</span><strong>${wrong} (${right + wrong ? 100 - pct : 0}%)</strong></div>
          </div>
        </div>
        <table class="ppdk-table">
          <thead><tr><th>Question</th><th>Right</th><th>Wrong</th></tr></thead>
          <tbody>${stats.map(r => `<tr><td>${escapeHtml(r.question)}</td><td>${r.correct}</td><td>${r.wrong}</td></tr>`).join("") || `<tr><td colspan="3">No question data yet.</td></tr>`}</tbody>
        </table>
      </article>
      <article class="panel-card">
        <div class="panel-head">
          <h2>🏆 Leaderboard</h2>
          <select id="star-quiz" class="no-print" aria-label="Stars for">
            <option value="">All quizzes</option>
            ${titles.map(t => `<option ${t === state.starQuiz ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}
          </select>
        </div>
        <div class="student-progress-list">
          ${board.map((s, i) => `
            <button class="leader-row" data-select-student="${s.id}">
              <span class="medal">${s.attempts ? ["🥇","🥈","🥉"][i] || i + 1 : "–"}</span>
              ${photo(s.id)}
              <span class="leader-info">
                <strong>${escapeHtml(s.name)}</strong>
                <small>${s.attempts ? `${s.accuracy}% right` : "Not started yet"}</small>
                <span class="progress-track"><span class="progress-fill" style="width:${s.accuracy}%"></span></span>
              </span>
              <span class="points">⭐ ${s.stars}</span>
            </button>`).join("")}
        </div>
      </article>
    </section>
    ${titles.length ? `<div class="form-actions no-print">
      <div class="csv-menu">
        <button class="btn" id="csv-btn" aria-expanded="false" aria-controls="csv-choices">Download CSV <span aria-hidden="true">▾</span></button>
        <div id="csv-choices" class="csv-choices" hidden>
          <button type="button" class="sub-item" id="export-questions-csv" ${stats.length ? "" : "disabled"}>Quiz results</button>
          <button type="button" class="sub-item" id="export-leaderboard-csv">Leaderboard</button>
        </div>
      </div>
      <button class="btn" id="print-btn">Print</button>
    </div>` : ""}`;

  bindViews();
  $("quiz-select").onchange = e => { state.selectedQuizTitle = e.target.value; renderClassDashboard(); };
  $("star-quiz").onchange = e => { state.starQuiz = e.target.value; renderClassDashboard(); };
  if (titles.length) {
    $("csv-btn").onclick = () => showCsvChoices($("csv-choices").hidden);
    $("export-questions-csv").onclick = () => {
      showCsvChoices(false);
      downloadBlob(TeacherService.toCsv(TeacherService.questionCsvRows(state.selectedQuizTitle, stats)),
        fileName(state.selectedQuizTitle, "class_results"));
    };
    $("export-leaderboard-csv").onclick = () => {
      showCsvChoices(false);
      downloadBlob(TeacherService.toCsv(TeacherService.leaderboardCsvRows(state.starQuiz, board)),
        fileName(state.starQuiz || "All quizzes", "leaderboard"));
    };
    $("print-btn").onclick = () => window.print();
  }
  ROOT.querySelectorAll("[data-select-student]").forEach(el => el.onclick = () => {
    state.selectedStudentId = el.dataset.selectStudent;
    state.progressView = "student";
    renderProgress();
  });
}

/* ================= ALL QUIZZES ================= */
const filters = { text: "", when: "all", student: "all", subject: "all" };

function quizzesHtml() {
  const options = (key, list) => `<select data-filter="${key}" aria-label="${key}">${list.map(([v, t]) =>
    `<option value="${escapeHtml(v)}" ${filters[key] === v ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}</select>`;
  return `
      <div class="filter-bar">
        <input type="search" data-filter="text" placeholder="Search quiz or question" aria-label="Search" value="${escapeHtml(filters.text)}">
        ${options("when", [["all","Any time"],["Past","Past"],["Today","Today"],["Upcoming","Upcoming"]])}
        ${options("student", [["all","All students"], ...state.students.map(s => [s.id, s.name])])}
        ${options("subject", [["all","All subjects"], ...[...new Set(state.lessons.map(l => l.subject))].map(s => [s, s])])}
      </div>
      <div id="quiz-list"></div>`;

}

function bindQuizzes() {
  ROOT.querySelectorAll("[data-filter]").forEach(el => {
    el.oninput = () => { filters[el.dataset.filter] = el.value; drawQuizList(); };
  });
  drawQuizList();
}

function drawQuizList() {
  const today = TeacherService.isoDate();
  const text = filters.text.trim().toLowerCase();
  const rows = state.lessons
    .map(l => ({ l, questions: l.questions || [], when: l.date < today ? "Past" : l.date > today ? "Upcoming" : "Today" }))
    .filter(({ l, questions, when }) =>
      (filters.when === "all" || filters.when === when) &&
      (filters.student === "all" || l.assigned?.includes("all") || l.assigned?.includes(filters.student)) &&
      (filters.subject === "all" || filters.subject === l.subject) &&
      [l.title, ...questions.map(x => x.text)].join(" ").toLowerCase().includes(text))
    .sort((a, b) => b.l.date.localeCompare(a.l.date) || a.l.time.localeCompare(b.l.time));

  $("quiz-list").innerHTML = rows.length ? `
    <p class="quiz-total">${rows.length} ${rows.length === 1 ? "quiz" : "quizzes"}</p>
    <div class="table-scroll"><table class="ppdk-table">
      <thead><tr><th>Quiz</th><th>Subject</th><th>Questions</th><th>Date</th><th>Students</th></tr></thead>
      <tbody>${rows.map(({ l, questions, when }) => `
        <tr>
          <td><button class="link-btn" data-open-lesson="${escapeHtml(l.id)}">${escapeHtml(l.title)}</button></td>
          <td>${escapeHtml(l.subject)}</td>
          <td>${questions.length ? `<details><summary>${questions.length} ${questions.length === 1 ? "question" : "questions"}</summary>
            <ol>${questions.map(x => `<li>${escapeHtml(x.text || "(picture question)")}<br>
              <small>Answer: ${escapeHtml(x.answers?.find(a => a.correct)?.text || "not set")}</small></li>`).join("")}</ol></details>` : "No questions yet"}</td>
          <td>${dateLabel(l.date)} <span class="tag ${when}">${when}</span></td>
          <td>${escapeHtml(assignedLabel(l.assigned))}</td>
        </tr>`).join("")}
      </tbody>
    </table></div>` : `<p class="empty">No quizzes match.</p>`;
  bindLessonOpeners();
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
    subject: "Mathematics",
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
              ${[...new Set(["Mathematics","Language","Matching","Shapes and Colours", ...state.lessons.map(l => l.subject)])].map(s =>
                `<option ${les.subject === s ? "selected" : ""}>${escapeHtml(s)}</option>`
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
    reader.onload = async () => {
      const picture = await shrinkPicture(reader.result);
      syncLessonForm(); les.image = picture; renderCreateLesson();
    };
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
    // the Game Engine hides lessons without questions
    if (!les.questions.length) {
      showFormMessage("Add at least one question, or students will not see this lesson.");
      return;
    }
    const res = await TeacherService.saveLesson(les);
    if (!res.saved) {
      showFormMessage("Lesson NOT saved. Check the server, or use fewer pictures, then try again.");
      return;
    }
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
          ${q.image?.startsWith("data:") ? `<img src="${escapeHtml(q.image)}" alt="Question picture">` : `<span aria-hidden="true">${escapeHtml(q.image || "⭐")}</span>`}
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
    reader.onload = async () => {
      const picture = await shrinkPicture(reader.result);
      syncQuestionForm(); q.image = picture; renderNewQuestion();
    };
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
  const answerKey = () => q.text + "|" + q.answers.find(a => a.correct)?.text;
  const before = answerKey();
  $("save-q-btn").onclick = () => {
    syncQuestionForm();
    // an old hint or praise would be wrong for a changed question
    if (answerKey() !== before) { delete q.hint; delete q.feedback; }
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

// Resize a picture to 480 px at most, so many lessons fit in the saved list
async function shrinkPicture(dataUrl) {
  try {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const scale = Math.min(1, 480 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    const small = canvas.toDataURL("image/webp", 0.8);
    return small.length < dataUrl.length ? small : dataUrl;
  } catch (e) { return dataUrl; }
}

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
  // the mark at the start lets Excel show é, emoji and other letters correctly
  link.href = URL.createObjectURL(new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

/* Sidebar nav bindings: Lessons and Progress open a dropdown */
document.querySelectorAll(".nav-item").forEach(btn => {
  btn.onclick = () => {
    const group = btn.closest(".nav-group");
    if (!group) return navigate(btn.dataset.nav);
    const menu = group.querySelector(".sub-nav");
    menu.hidden = !menu.hidden;
    btn.setAttribute("aria-expanded", !menu.hidden);
  };
});
document.querySelectorAll("[data-sub]").forEach(btn => {
  btn.onclick = () => {
    const page = btn.closest(".nav-group").dataset.group;
    if (page === "lessons") state.lessonTab = btn.dataset.sub;
    else state.progressView = btn.dataset.sub;
    navigate(page);
  };
});

$("logout").onclick = () => $("logout-dialog").showModal();
$("logout-no").onclick = () => $("logout-dialog").close();
$("logout-yes").onclick = async () => {
  // end the session on the server too, not only in this browser
  try {
    const response = await fetch("/api/logout", { method: "POST" });
    if (!response.ok) throw new Error("Logout failed");
  } catch (e) {
    $("logout-title").textContent = "Unable to log out. Check the server and try again.";
    return;
  }
  sessionStorage.clear();
  window.location.replace("../user_access/user_access.html");
};

// pick up new results when the teacher returns, without discarding a half-filled form
window.addEventListener("focus", async () => {
  if ($("save-lesson-btn") || $("save-q-btn")) return;
  await refreshData();
  navigate(state.nav);
});
window.addEventListener("online", () => TeacherService.flushQueue());

(async function init() {
  await refreshData();
  renderHome(); // draw first, so a missing tracker file cannot leave the page blank
  if (typeof ProgressTracker !== "undefined") ProgressTracker.syncToCloud();
})();
