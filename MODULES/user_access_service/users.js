const bcrypt = require("bcryptjs");

// Sample user accounts for testing
const users = [
    {
        userName: "Student01",
        displayName: "Ahmad",
        passwordHash: bcrypt.hashSync("1234", 10),
        role: "Student",
        image: "images/ahmad.jpg"
    },
    {
        userName: "Student02",
        displayName: "Khadijah",
        passwordHash: bcrypt.hashSync("2345", 10),
        role: "Student",
        image: "images/khadijah.jpeg"
    },
    {
        userName: "Student03",
        displayName: "Steve",
        passwordHash: bcrypt.hashSync("3456", 10),
        role: "Student",
        image: "images/steve.jpeg"
    },
    {
        userName: "Teacher01",
        displayName: "Teacher",
        passwordHash: bcrypt.hashSync("teacher4567", 10),
        role: "Teacher"
    }
];

module.exports = users;