
const gameRoutes = require("../game_engine_service/server");

const progressRoutes = require("../progress_tracker_service/progress_tracker_service");
const teacherRoutes = require("../teacher_dashboard_service/teacher_routes");
const express = require("express");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const path = require("path");
const crypto = require("crypto");

const users = require("./users");
const { requirePageRole, requireOwnProgress } = require("./security");

const app = express();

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

const PORT = 3000;

// Manage user session
app.use(session({
    secret: process.env.SESSION_SECRET ||
            crypto.randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    rolling: true, // one hour from the last use, not from the login
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 60 * 60 * 1000
    }
}));

// Read JSON request. Lessons with pictures and long offline queues are bigger
// than the default 100 KB, so logged-in users get a higher limit there.
app.use("/api/teacher", requireRole("Teacher"), express.json({ limit: "20mb" }));
app.use("/api/progress", requireLogin, express.json({ limit: "2mb" }));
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
// Prevent browser caching of private API responses
app.use("/api", function(req, res, next) {

    res.set("Cache-Control", "no-store");

    next();

});

// Connect Game Engine module
app.use("/api/activities", requireRole("Student"));
app.use("/api/config", requireRole("Student"));
app.use("/api", gameRoutes);


// Connect Progress Tracker module (login required)
function requireLogin(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({ message: "Please login first." });
    }
    next();
}

app.get("/api/progress/all", requireRole("Teacher"));
app.post("/api/progress/sync", requireLogin, requireOwnProgress);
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

// Slow down PIN guessing: after 5 wrong tries, wait one minute
const MAX_TRIES = 5;
const WAIT_MS = 60 * 1000;
const wrongTries = new Map(); // userName -> { count, until }

// Authenticate user
app.post("/api/login", async function(req, res) {

    const { username, password, role } = req.body || {};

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

    const tries = wrongTries.get(user.userName) || { count: 0, until: 0 };

    if (tries.until > Date.now()) {

        return res.status(429).json({
            message: "Too many tries. Please wait one minute."
        });

    }

    const validPassword = await bcrypt.compare(
        password,
        user.passwordHash
    );

    if (!validPassword) {

        const count = tries.count + 1;

        wrongTries.set(user.userName, count >= MAX_TRIES
            ? { count: 0, until: Date.now() + WAIT_MS }
            : { count: count, until: 0 });

        return res.status(401).json({
            message: "Invalid login details."
        });

    }

    wrongTries.delete(user.userName);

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

// The dashboard page itself is sent to teachers only
app.get("/MODULES/teacher_dashboard/teacher_dashboard.html", requirePageRole("Teacher"));

app.use("/MODULES/teacher_dashboard",
    express.static(path.join(modulesPath, "teacher_dashboard"))
);

app.use("/MODULES/progress_tracker",
    express.static(path.join(modulesPath, "progress_tracker"))
);

app.use("/MODULES/pwa",
    express.static(path.join(modulesPath, "pwa"))
);

// The service worker must be at the top address to cover every page
app.get("/sw.js", function(req, res) {

    res.set("Cache-Control", "no-cache");
    res.sendFile(path.join(modulesPath, "pwa", "sw.js"));

});

// Start from welcome page
app.get("/", function(req, res) {

    res.redirect("/MODULES/user_access/index.html");

});

// Unexpected errors: a short message, without server details
app.use(function(error, req, res, next) {

    console.error(error.message);

    if (res.headersSent) return next(error);

    res.status(error.status || 500).json({
        message: "Something went wrong."
    });

});

// Start server
app.listen(PORT, function(error) {

    // Express 5 also calls this when the port is already in use
    if (error) {
        console.error("Server not started: " + error.message);
        process.exit(1);
    }

    console.log(
        "User Access Server running at http://localhost:" + PORT
    );

});
