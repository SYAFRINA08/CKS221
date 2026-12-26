// Sample user accounts
const users = [
    {
        username: "student1",
        password: "1234",
        role: "student"
    },
    {
        username: "teacher1",
        password: "4567",
        role: "teacher",
        userName: "Student01",
        fullName: "Ahmad Hassan bin Zulkifli",
        displayName: "Ahmad",
        pinNumber: "1234",
        role: "Student",
        image: "images/ahmad.jpg"
    },
    {
        userName: "Student02",
        fullName: "Siti Khadijah binti Ariffin",
        displayName: "Khadijah",
        pinNumber: "2345",
        role: "Student",
        image: "images/khadijah.jpeg"
    },
    {
        userName: "Student03",
        fullName: "Steve Rogers",
        displayName: "Steve",
        pinNumber: "3456",
        role: "Student",
        image: "images/steve.jpeg"
    },
    {
        userName: "Teacher01",
        pinNumber: "teacher4567",
        role: "Teacher"
    }
];

// Check user login details
function authenticateUser(username, password, selectedRole) {
    const user = users.find(function(user) {
        return user.userName === username &&
               user.pinNumber === password &&
               user.role === selectedRole;
    });

    return user || null;
}