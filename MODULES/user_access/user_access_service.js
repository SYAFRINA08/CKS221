// Retrieve student profiles from server
async function getStudentProfiles() {

    const response = await fetch("/api/students");

    if (!response.ok) {
        throw new Error("Unable to load profiles.");
    }

    return await response.json();

}

// Authenticate user through API
async function authenticateUser(username, password, selectedRole) {

    const response = await fetch("/api/login", {

        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify({
            username: username,
            password: password,
            role: selectedRole
        })

    });

    if (response.status === 401) {
        return null;
    }

    // too many wrong tries: show the server's message
    if (response.status === 429) {
        const error = new Error((await response.json()).message);
        error.showToUser = true;
        throw error;
    }

    if (!response.ok) {
        throw new Error("Login service unavailable.");
    }

    const data = await response.json();

    return data.user;

}


