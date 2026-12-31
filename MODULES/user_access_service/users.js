// Sample user accounts for testing (the demo PINs and password are in README.md).
// Only bcrypt hashes are kept here. To make a new one, run this in MODULES:
//   node -e "console.log(require('bcryptjs').hashSync('1234', 10))"
const users = [
    {
        userName: "Student01",
        displayName: "Ahmad",
        passwordHash: "$2b$10$DgodGRM3R4fKTfeJcezMHOvMt9YozU/cyLoekMyC9p2jRHkDZHvsG",
        role: "Student",
        image: "images/ahmad.jpg"
    },
    {
        userName: "Student02",
        displayName: "Khadijah",
        passwordHash: "$2b$10$VYTV3qwbulcx7iUOQnRlUOp4ZFF57otxIn1ejF5RPWwCZSQ7i8Gh2",
        role: "Student",
        image: "images/khadijah.jpeg"
    },
    {
        userName: "Student03",
        displayName: "Steve",
        passwordHash: "$2b$10$zTTEZ8gw.pbZ4KaV.pwfTOsZoqZgi5VqxXqHtZjVID0hJeP4D6b6O",
        role: "Student",
        image: "images/steve.jpeg"
    },
    {
        userName: "Teacher01",
        displayName: "Teacher",
        passwordHash: "$2b$10$jyXGywhFkqGBi4GOOk4GWOScbEXBe3GNjc3XoUJPcUilGdaKFx.Fm",
        role: "Teacher"
    }
];

module.exports = users;
