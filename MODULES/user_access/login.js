const selectedRole = sessionStorage.getItem("selectedRole");

let selectedStudent = null;

const pinInput = document.getElementById("student-pin");
const message = document.getElementById("message");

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
async function displayProfiles() {

    const profileContainer =
        document.getElementById("student-profiles");

    profileContainer.innerHTML = "";

   let students;

try {

    students = await getStudentProfiles();

}  catch (error) {

    console.error(error);

    message.textContent = "Unable to connect to server.";

    return;

}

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

    pinInput.focus();

}

// Enter PIN using keypad
function enterPin(number) {

    if (pinInput.value.length < 4) {

        pinInput.value += number;

    }

    message.textContent = "";

}

// Clear all PIN digits
function clearPin() {

    pinInput.value = "";

    message.textContent = "";

}

// Delete last PIN digit
function deletePin() {

    pinInput.value = pinInput.value.slice(0, -1);

    message.textContent = "";

}

// Allow only numbers when using physical keyboard
pinInput.addEventListener("input", function() {

    pinInput.value = pinInput.value
        .replace(/[^0-9]/g, "")
        .slice(0, 4);

    message.textContent = "";

});

// Student login
document.getElementById("student-form").addEventListener(
    "submit", async function(event) {

    event.preventDefault();

    const pin = pinInput.value;

    if (!selectedStudent) {

        return;

    }

    if (!/^[0-9]{4}$/.test(pin)) {

        message.textContent = "Enter 4 numbers.";

        pinInput.focus();

        return;

    }

    let user;

try {

    user = await authenticateUser(
        selectedStudent.userName,
        pin,
        "Student"
    );

} catch (error) {
    console.error(error);

    clearPin();

    if (error.status === 429) {

        message.textContent =
            "Too many attempts. Please wait one minute.";

    } else {

        message.textContent = error.showToUser
            ? error.message
            : "Unable to connect to server.";

    }

    pinInput.focus();

    return;

}

    if (user) {

        sessionStorage.setItem("currentUser", user.userName);

        sessionStorage.setItem("currentRole", user.role);

        sessionStorage.setItem("currentName", user.displayName);

        sessionStorage.setItem("currentImage", user.image);

        window.location.href = "student_role.html";

    } else {

        clearPin();

        message.textContent =
            "Oops! Let's try your PIN again.";

        pinInput.focus();

    }

});

// Teacher login
document.getElementById("login-form").addEventListener(
    "submit", async function(event) {

    event.preventDefault();

    const username =
        document.getElementById("username").value.trim();

    const password =
        document.getElementById("password").value;

    let user;

try {

    user = await authenticateUser(
        username,
        password,
        "Teacher"
    );

} catch (error) {

    console.error(error);

    if (error.status === 429) {

        message.textContent =
            "Too many attempts. Please wait one minute.";

    } else {

        message.textContent = error.showToUser
            ? error.message
            : "Unable to connect to server.";

    }

    return;

}

    if (user) {

        sessionStorage.setItem("currentUser", user.userName);

        sessionStorage.setItem("currentRole", user.role);

        sessionStorage.removeItem("currentName");

        sessionStorage.removeItem("currentImage");

        window.location.href = "../teacher_dashboard/teacher_dashboard.html";

    } else {

        message.textContent =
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

    document.querySelector(".student-profile-btn")?.focus();

}

// Return to role selection
function goBack() {

    sessionStorage.removeItem("selectedRole");

    window.location.href = "user_access.html";

}
