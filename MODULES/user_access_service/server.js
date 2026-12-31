const gameRoutes = require("../game_engine_service/server");

const progressRoutes = require(
    "../progress_tracker_service/progress_tracker_service"
);

const teacherRoutes = require(
    "../teacher_dashboard_service/teacher_routes"
);

const express = require("express");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const path = require("path");
const crypto = require("crypto");

const storage = require("../storage");

const {
    requirePageRole,
    requireOwnProgress
} = require("./security");

const app = express();
const PORT = 3000;

// Performance and latency monitoring
app.use((req, res, next) => {

    const startTime = process.hrtime.bigint();

    res.on("finish", () => {

        const endTime = process.hrtime.bigint();

        const duration =
            Number(endTime - startTime) / 1000000;

        console.log(
            `${req.method} ${req.path} | Status: ${res.statusCode} | ${duration.toFixed(2)} ms`
        );

    });

    next();

});

// Manage user session
app.use(session({

    secret: process.env.SESSION_SECRET ||
            crypto.randomBytes(32).toString("hex"),

    resave: false,

    saveUninitialized: false,

    rolling: true,

    cookie: {

        httpOnly: true,

        sameSite: "lax",

        maxAge: 60 * 60 * 1000

    }

}));

// Read JSON requests
app.use(
    "/api/teacher",
    requireRole("Teacher"),
    express.json({ limit: "20mb" })
);

app.use(
    "/api/progress",
    requireLogin,
    express.json({ limit: "2mb" })
);

app.use(express.json());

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

// Check whether user is logged in
function requireLogin(req, res, next) {

    if (!req.session.user) {

        return res.status(401).json({
            message: "Please login first."
        });

    }

    next();

}

// Prevent browser caching of private API responses
app.use("/api", function(req, res, next) {

    res.set("Cache-Control", "no-store");

    next();

});

// Connect Game Engine module
app.use("/api/activities", requireRole("Student"));

app.use("/api/config", requireRole("Student"));

app.use("/api", gameRoutes);

// Connect Progress Tracker module
app.get(
    "/api/progress/all",
    requireRole("Teacher")
);

app.post(
    "/api/progress/sync",
    requireLogin,
    requireOwnProgress
);

app.use(
    "/api/progress",
    requireLogin,
    progressRoutes
);

// Connect Teacher Dashboard module
app.use(
    "/api/teacher",
    requireRole("Teacher"),
    teacherRoutes
);

// Retrieve student profiles from database
app.get("/api/students", async function(req, res) {

    const users = await storage.read("users");

    const students = users

        .filter(user => user.role === "Student")

        .map(user => ({

            userName: user.userName,

            displayName: user.displayName,

            image: user.image

        }));

    res.json(students);

});

// Login rate limiting
const MAX_TRIES = 5;
const WAIT_MS = 60 * 1000;

const wrongTries = new Map();

// Authenticate user
app.post("/api/login", async function(req, res) {

    const { username, password, role } = req.body || {};

    // Validate login details
    if (
        typeof username !== "string" ||
        typeof password !== "string" ||
        !["Student", "Teacher"].includes(role)
    ) {

        return res.status(400).json({
            message: "Invalid login details."
        });

    }

    // Retrieve users from database
    const users = await storage.read("users");

    const user = users.find(function(user) {

        return user.userName === username &&
               user.role === role;

    });

    // Check user existence
    if (!user) {

        return res.status(401).json({
            message: "Invalid login details."
        });

    }

    // Check login attempts
    const tries = wrongTries.get(user.userName) || {

        count: 0,

        until: 0

    };

    if (tries.until > Date.now()) {

        return res.status(429).json({
            message: "Too many tries. Please wait one minute."
        });

    }

    // Verify hashed password
    const validPassword = await bcrypt.compare(
        password,
        user.passwordHash
    );

    if (!validPassword) {

        const count = tries.count + 1;

        wrongTries.set(

            user.userName,

            count >= MAX_TRIES

                ? {
                    count: 0,
                    until: Date.now() + WAIT_MS
                }

                : {
                    count: count,
                    until: 0
                }

        );

        return res.status(401).json({
            message: "Invalid login details."
        });

    }

    // Reset login attempts after successful login
    wrongTries.delete(user.userName);

    // Create a new session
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

// Retrieve current authenticated user
app.get("/api/profile", function(req, res) {

    if (!req.session.user) {

        return res.status(401).json({
            message: "Not logged in."
        });

    }

    res.json(req.session.user);

});

// Check student access
app.get(

    "/api/student/access",

    requireRole("Student"),

    function(req, res) {

        res.json({

            access: true

        });

    }

);

// Retrieve lessons assigned to logged-in student
app.get(

    "/api/student/lessons",

    requireRole("Student"),

    async function(req, res) {

        const lessons = await teacherRoutes.lessonsFor(
            req.session.user.userName
        );

        res.json(lessons);

    }

);

// Check teacher access
app.get(

    "/api/teacher/access",

    requireRole("Teacher"),

    function(req, res) {

        res.json({

            access: true

        });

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

// User Access module
app.use(

    "/MODULES/user_access",

    express.static(
        path.join(modulesPath, "user_access")
    )

);

// Game Engine module
app.use(

    "/MODULES/game_engine",

    express.static(
        path.join(modulesPath, "game_engine")
    )

);

// Feedback and Reward module
app.use(

    "/MODULES/feedback_reward",

    express.static(
        path.join(modulesPath, "feedback_reward")
    )

);

// Feedback and Reward service
app.use(

    "/MODULES/feedback_reward_service",

    express.static(
        path.join(modulesPath, "feedback_reward_service")
    )

);

// Protect Teacher Dashboard page
app.get(

    "/MODULES/teacher_dashboard/teacher_dashboard.html",

    requirePageRole("Teacher")

);

// Teacher Dashboard module
app.use(

    "/MODULES/teacher_dashboard",

    express.static(
        path.join(modulesPath, "teacher_dashboard")
    )

);

// Progress Tracker module
app.use(

    "/MODULES/progress_tracker",

    express.static(
        path.join(modulesPath, "progress_tracker")
    )

);

// Progressive Web App
app.use(

    "/MODULES/pwa",

    express.static(
        path.join(modulesPath, "pwa")
    )

);

// Serve service worker
app.get("/sw.js", function(req, res) {

    res.set("Cache-Control", "no-cache");

    res.sendFile(
        path.join(modulesPath, "pwa", "sw.js")
    );

});

// Start from welcome page
app.get("/", function(req, res) {

    res.redirect("/MODULES/user_access/index.html");

});

// Global error handling
app.use(function(error, req, res, next) {

    console.error(error.message);

    if (res.headersSent) {

        return next(error);

    }

    res.status(error.status || 500).json({

        message: "Something went wrong."

    });

});

// Initialize database and start server
async function startServer() {

    try {

        await storage.init();

        app.listen(PORT, function(error) {

            if (error) {

                console.error(error.message);

                process.exit(1);

            }

            console.log(
                "User Access Server running at http://localhost:" + PORT
            );

        });

    } catch (error) {

        console.error(
            "Unable to start server:",
            error.message
        );

        process.exit(1);

    }

}

startServer();