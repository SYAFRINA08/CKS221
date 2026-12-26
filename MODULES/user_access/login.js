const selectedRole = sessionStorage.getItem("selectedRole");

let selectedStudent = null;

// Display login based on selected role
if (selectedRole === "Student") {

    document.getElementById("login-title").textContent =
        "Student Login";

    document.getElementById("student-login").hidden = false;

    displayProfiles();

} else if (selectedRole === "Teacher") {

    document.getElementById("login-title").textContent =
        "Teacher Login";

    document.getElementById("teacher-login").hidden = false;

} else {

    window.location.replace("user_access.html");

}

// Display student profiles
function displayProfiles() {

    const profileContainer =
        document.getElementById("student-profiles");

    const students = users.filter(function(user) {
        return user.role === "Student";
    });

    students.forEach(function(student) {

        const button = document.createElement("button");

        button.type = "button";
        button.className = "student-profile-btn";

        const image = document.createElement("img");
        image.src = student.image;
        image.alt = "";

        const displayName = document.createElement("span");
        displayName.textContent = student.displayName;

        button.appendChild(image);
        button.appendChild(displayName);

        button.onclick = function() {
            selectStudent(student);
        };

        profileContainer.appendChild(button);

    });
}

// Select student profile
function selectStudent(student) {

    selectedStudent = student;

    document.getElementById("profile-section").hidden = true;
    document.getElementById("profile-back").hidden = true;
    document.getElementById("pin-section").hidden = false;

    document.getElementById("student-display-name").textContent =
        "Hello, " + student.displayName + "!";

    document.getElementById("selected-image").src =
        student.image;

    clearPin();

}

// Enter PIN using keypad
function enterPin(number) {

    const pin = document.getElementById("student-pin");

    if (pin.value.length < 4) {
        pin.value += number;
    }

    document.getElementById("message").textContent = "";
    else {

    clearPin();

    document.getElementById("message").textContent =
        "Oops! Wrong PIN. Try again.";

    }
}

// Clear all PIN digits
function clearPin() {

    document.getElementById("student-pin").value = "";
    document.getElementById("message").textContent = "";

}

// Delete last PIN digit
function deletePin() {

    const pin = document.getElementById("student-pin");

    pin.value = pin.value.slice(0, -1);

}

// Student login
document.getElementById("student-form").addEventListener(
    "submit", function(event) {

    event.preventDefault();

    const pin = document.getElementById("student-pin").value;

    if (!selectedStudent) {
        return;
    }

    if (pin.length !== 4) {

        document.getElementById("message").textContent =
            "Enter 4 numbers.";

        return;
    }

    const user = authenticateUser(
        selectedStudent.userName,
        pin,
        "Student"
    );

    if (user) {

        sessionStorage.setItem("currentUser", user.userName);
        sessionStorage.setItem("currentRole", user.role);
        sessionStorage.setItem("currentName", user.displayName);

        window.location.href = "student_home.html";

    } else {

        clearPin();

        document.getElementById("message").textContent =
            "Wrong PIN. Try again.";

    }

});

// Teacher login
document.getElementById("login-form").addEventListener(
    "submit", function(event) {

    event.preventDefault();

    const username =
        document.getElementById("username").value.trim();

    const password =
        document.getElementById("password").value;

    const user = authenticateUser(
        username,
        password,
        "Teacher"
    );

    if (user) {

        sessionStorage.setItem("currentUser", user.userName);
        sessionStorage.setItem("currentRole", user.role);

        window.location.href = "teacher_dashboard.html";

    } else {

        document.getElementById("message").textContent =
            "Incorrect username or password.";

        document.getElementById("password").value = "";
        document.getElementById("password").focus();

    }

});

// Return to student profile selection
function changeProfile() {

    selectedStudent = null;

    clearPin();

    document.getElementById("pin-section").hidden = true;
    document.getElementById("profile-section").hidden = false;
    document.getElementById("profile-back").hidden = false;

}

// Return to role selection
function goBack() {

    sessionStorage.removeItem("selectedRole");

    window.location.href = "user_access.html";

}