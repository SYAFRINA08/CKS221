
const gameRoutes = require("../game_engine_service/server");

const progressRoutes = require("../progress_tracker_service/progress_tracker_service");
const teacherRoutes = require("../teacher_dashboard_service/teacher_routes");
const express = require("express");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const path = require("path");
const crypto = require("crypto");

const users = require("./users");

const app = express();
const PORT = 3000;

// Read JSON request

// lessons with pictures are bigger than the default 100 KB limit
app.use("/api/teacher", express.json({ limit: "5mb" }));
app.use(express.json());

// Manage user session
app.use(session({
    secret: process.env.SESSION_SECRET ||
            crypto.randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 60 * 60 * 1000
    }
}));

// Check user role
function requireRole(role) {

    return function(req, res, next) {

        if (!req.session.user) {
            return res.status(401).json({
                message: "Please login first."
            });
        }

        if (req.session.user.role !== role) {
            return res.status(403).json({
                message: "Access denied."
            });
        }

        next();
    };
}


// Connect Game Engine module
app.use("/api", gameRoutes);


// Connect Progress Tracker module (login required)
function requireLogin(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({ message: "Please login first." });
    }
    next();
}

app.get("/api/progress/all", requireRole("Teacher"));
app.use("/api/progress", requireLogin, progressRoutes);

// Connect Teacher Dashboard service (teachers only)
app.use("/api/teacher", requireRole("Teacher"), teacherRoutes);

// Retrieve student profiles
app.get("/api/students", function(req, res) {

    const students = users
        .filter(user => user.role === "Student")
        .map(user => ({
            userName: user.userName,
            displayName: user.displayName,
            image: user.image
        }));

    res.json(students);

});

// Authenticate user
app.post("/api/login", async function(req, res) {

    const { username, password, role } = req.body;

    if (typeof username !== "string" ||
        typeof password !== "string" ||
        !["Student", "Teacher"].includes(role)) {

        return res.status(400).json({
            message: "Invalid login details."
        });
    }

    const user = users.find(function(user) {

        return user.userName === username &&
               user.role === role;

    });

    if (!user) {

        return res.status(401).json({
            message: "Invalid login details."
        });

    }

    const validPassword = await bcrypt.compare(
        password,
        user.passwordHash
    );

    if (!validPassword) {

        return res.status(401).json({
            message: "Invalid login details."
        });

    }

    // Create a new session after login
    req.session.regenerate(function(error) {

        if (error) {
            return res.status(500).json({
                message: "Unable to create session."
            });
        }

        req.session.user = {
            userName: user.userName,
            displayName: user.displayName,
            role: user.role,
            image: user.image
        };

        req.session.save(function(error) {

            if (error) {
                return res.status(500).json({
                    message: "Unable to save session."
                });
            }

            res.json({
                success: true,
                user: req.session.user
            });

        });

    });

});

// Retrieve current user
app.get("/api/profile", function(req, res) {

    if (!req.session.user) {

        return res.status(401).json({
            message: "Not logged in."
        });

    }

    res.json(req.session.user);

});

// Check student access
app.get("/api/student/access",
    requireRole("Student"),
    function(req, res) {

        res.json({ access: true });

    }
);

// Lessons assigned to the logged-in student
app.get("/api/student/lessons",
    requireRole("Student"),
    function(req, res) {

        res.json(teacherRoutes.lessonsFor(req.session.user.userName));

    }
);

// Check teacher access
app.get("/api/teacher/access",
    requireRole("Teacher"),
    function(req, res) {

        res.json({ access: true });

    }
);

// Logout user
app.post("/api/logout", function(req, res) {

    req.session.destroy(function(error) {

        if (error) {
            return res.status(500).json({
                message: "Logout failed."
            });
        }

        res.clearCookie("connect.sid");

        res.json({
            success: true
        });

    });

});

// Serve front-end modules
const modulesPath = path.join(__dirname, "..");

app.use("/MODULES/user_access",
    express.static(path.join(modulesPath, "user_access"))
);

app.use("/MODULES/game_engine",
    express.static(path.join(modulesPath, "game_engine"))
);

app.use("/MODULES/feedback_reward",
    express.static(path.join(modulesPath, "feedback_reward"))
);

app.use("/MODULES/feedback_reward_service",
    express.static(path.join(modulesPath, "feedback_reward_service"))
);

app.use("/MODULES/teacher_dashboard",
    express.static(path.join(modulesPath, "teacher_dashboard"))
);

app.use("/MODULES/progress_tracker",
    express.static(path.join(modulesPath, "progress_tracker"))
);

// Start from welcome page
app.get("/", function(req, res) {

    res.redirect("/MODULES/user_access/index.html");

});

// Start server
app.listen(PORT, function() {

    console.log(
        "User Access Server running at http://localhost:" + PORT
    );

});