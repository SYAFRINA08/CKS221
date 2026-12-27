// Only teachers can open this page
if (sessionStorage.getItem("currentRole") !== "Teacher") {
    window.location.replace("../user_access/user_access.html");
}

const studentList = document.getElementById("student");

// Put student names in the dropdown
function displayStudents() {
    getAttempts().forEach(function(record) {
        // Check the name is not already in the list
        const found = Array.from(studentList.options).some(function(option) {
            return option.value === record.student;
        });

        if (!found) {
            studentList.add(new Option(record.student, record.student));
        }
    });
}

// Get records of the selected student
function getStudentRecords() {
    return getAttempts().filter(function(record) {
        return record.student === studentList.value;
    });
}

// Show summary and history table
function displayProgress() {
    const records = getStudentRecords();
    const total = summarise(records);

    document.getElementById("summary").textContent =
        "Accuracy: " + total.accuracy + "%, Mistakes: " + total.mistakes +
        ", Time: " + total.minutes + " minutes, Points: " + total.points;

    const table = document.getElementById("history");
    table.textContent = "";

    records.forEach(function(record) {
        const row = table.insertRow();

        row.insertCell().textContent = record.date;
        row.insertCell().textContent = record.activity;

        // Accuracy bar (chart)
        const bar = document.createElement("meter");
        bar.max = 100;
        bar.value = accuracy(record);
        row.insertCell().append(bar, " " + accuracy(record) + "%");

        row.insertCell().textContent = record.mistakes;
        row.insertCell().textContent = record.minutes;
        row.insertCell().textContent = record.points;
    });
}

// Show lesson plan
function displayLessons() {
    const list = document.getElementById("lessons");
    list.textContent = "";

    getLessons().forEach(function(lesson, index) {
        if (lesson.student !== studentList.value) {
            return;
        }

        const item = document.createElement("li");
        item.textContent = lesson.date + ": " + lesson.activity + " ";

        const button = document.createElement("button");
        button.textContent = "Remove";
        button.onclick = function() {
            removeLesson(index);
        };

        item.appendChild(button);
        list.appendChild(item);
    });
}

// Add a new lesson
function addLesson() {
    const date = document.getElementById("date").value;

    if (date === "") {
        alert("Please choose a date.");
        return;
    }

    const lessons = getLessons();
    lessons.push({
        student: studentList.value,
        activity: document.getElementById("activity").value,
        date: date
    });

    saveLessons(lessons);
    displayLessons();
}

// Remove a lesson
function removeLesson(index) {
    const lessons = getLessons();
    lessons.splice(index, 1);
    saveLessons(lessons);
    displayLessons();
}

// Download report as CSV file
function downloadReport() {
    let csv = "date,activity,accuracy,mistakes,minutes,points\n";

    getStudentRecords().forEach(function(record) {
        csv += record.date + "," + record.activity + "," + accuracy(record) + "," +
            record.mistakes + "," + record.minutes + "," + record.points + "\n";
    });

    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = "report.csv";
    link.click();
}

// Log out
function logout() {
    sessionStorage.clear();
    window.location.replace("../user_access/user_access.html");
}

// Button actions
studentList.addEventListener("change", function() {
    displayProgress();
    displayLessons();
});
document.getElementById("add").addEventListener("click", addLesson);
document.getElementById("download").addEventListener("click", downloadReport);
document.getElementById("logout").addEventListener("click", logout);
document.getElementById("print").addEventListener("click", function() {
    window.print();
});

// Start the page
displayStudents();
displayProgress();
displayLessons();
