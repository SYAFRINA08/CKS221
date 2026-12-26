// Screen code: shows data and handles buttons.
const $ = id => document.getElementById(id);
const names = [...new Set(getAttempts().map(a => a.student))];
names.forEach(n => $("student").add(new Option(n, n)));

function selected() {
  return getAttempts().filter(a => a.student === $("student").value);
}

function addCell(row, content) {
  row.insertCell().append(content);
}

function show() {
  const list = selected();
  const s = summarise(list);
  $("summary").textContent = `Accuracy ${s.accuracy}%, mistakes ${s.mistakes}, time ${s.minutes} minutes, reward points ${s.points}`;

  $("history").textContent = "";
  list.forEach(a => {
    const row = $("history").insertRow();
    const bar = document.createElement("meter");
    bar.max = 100;
    bar.value = accuracy(a);
    addCell(row, a.date);
    addCell(row, a.activity);
    const cell = row.insertCell();
    cell.append(bar, ` ${accuracy(a)}%`);
    addCell(row, a.mistakes);
    addCell(row, a.minutes);
    addCell(row, a.points);
  });

  $("lessons").textContent = "";
  getLessons().forEach((lesson, index) => {
    if (lesson.student !== $("student").value) return;
    const item = document.createElement("li");
    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.onclick = () => {
      const all = getLessons();
      all.splice(index, 1);
      saveLessons(all);
      show();
    };
    item.append(`${lesson.date}: ${lesson.activity} `, remove);
    $("lessons").append(item);
  });
}

$("student").onchange = show;
$("add").onclick = () => {
  if (!$("date").value) return alert("Please choose a date.");
  saveLessons([...getLessons(), { student: $("student").value, activity: $("activity").value, date: $("date").value }]);
  show();
};
$("print").onclick = () => window.print();
$("download").onclick = () => {
  const rows = selected().map(a => [a.date, a.activity, accuracy(a), a.mistakes, a.minutes, a.points].join(","));
  const csv = ["date,activity,accuracy,mistakes,minutes,points", ...rows].join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = "report.csv";
  link.click();
};
show();
