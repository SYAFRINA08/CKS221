// Retrieve student profiles
async function getStudentProfiles() {

    const response = await fetch("/api/students");

    if (!response.ok) {

        throw new Error("Unable to load profiles.");

    }

    return await response.json();

}

// Authenticate user
async function authenticateUser(
    username,
    password,
    selectedRole
) {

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

    // Incorrect login details
    if (response.status === 401) {

        return null;

    }

    // Too many login attempts
    if (response.status === 429) {

        const error = new Error(
            "Too many attempts. Try again in 5 minutes."
        );

        error.status = 429;

        throw error;

    }

    // too many wrong tries: show the server's message
    if (response.status === 429) {
        const error = new Error((await response.json()).message);
        error.showToUser = true;
        throw error;
    }

    if (!response.ok) {
        const problem = new Error("Login service unavailable.");
        problem.status = response.status;
        throw problem;
    }

    const data = await response.json();

    return data.user;

}