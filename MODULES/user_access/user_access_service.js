
// Sample user accounts
const users = [
    {
        username: "student1",
        password: "1234",
        role: "Student"
    },
    {
        username: "teacher1",
        password: "teacher4567",
        role: "Teacher"
    }
];

// Check user login details
function authenticateUser(username, password, selectedRole) {
    const user = users.find(function(user) {
        return user.username === username &&
               user.password === password &&
               user.role === selectedRole;
    });

    return user || null;
}

