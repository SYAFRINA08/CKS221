
const users = [
    {
        username: "student1",
        password: "1234",
        role: "student"
    },
    {
        username: "teacher1",
        password: "4567",
        role: "teacher"
    }
];

function authenticateUser(username, password, selectedRole) {
    const user = users.find(function (user) {
        return user.username === username &&
               user.password === password &&
               user.role === selectedRole;
    });

    return user || null;
}
