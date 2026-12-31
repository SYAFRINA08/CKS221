const express = require("express");
const fs = require("fs");
const path = require("path");
const storage = require("../storage");

const router = express.Router();

const activitiesFile = path.join(
    __dirname,
    "../game_engine/activities.json"
);

// Retrieve student profiles
router.get("/students", async (req, res) => {

    const users = await storage.read("users");

    const students = users

        .filter(user => user.role === "Student")

        .map(user => ({
            id: user.userName,
            name: user.displayName,
            avatar: "🧒"
        }));

    res.json(students);

});

// Convert built-in activities into lessons
function gameToLesson(game) {

    const now = new Date();

    const date = [
        now.getFullYear(),
        now.getMonth() + 1,
        now.getDate()
    ].map(n => String(n).padStart(2, "0")).join("-");

    return {

        id: game.id,

        title: game.title,

        subject: game.category,

        description: game.description,

        ageGroup: game.ageGroup ?? "",

        image: game.icon,

        color: game.color,

        date,

        time: "09:00",

        assigned: ["all"],

        questions: game.questions.map(q => ({

            id: q.id,

            text: q.question,

            image: q.image || "",

            hint: q.hint,

            feedback: q.feedback,

            answers: q.options.map(o => ({

                text: o,

                correct: o === q.correctAnswer

            }))

        }))

    };

}

// Load lessons from database
async function loadLessons() {

    const data = JSON.parse(
        fs.readFileSync(activitiesFile, "utf8")
    );

    return storage.update("lessons", state => {

        // Preserve age groups for existing imported lessons
        for (const lesson of state.items) {

            const game = data.activities.find(
                item => item.id === lesson.id
            );

            if (
                game &&
                game.ageGroup &&
                lesson.ageGroup === undefined
            ) {

                lesson.ageGroup = game.ageGroup;

            }

        }

        // Import new games only once
        const fresh = data.activities.filter(
            game => !state.imported.includes(game.id)
        );

        for (const game of fresh) {

            if (!state.items.some(l => l.id === game.id)) {

                state.items.push(gameToLesson(game));

            }

            state.imported.push(game.id);

        }

        return state.items;

    });

}

// Retrieve lessons
router.get("/lessons", async (req, res) => {

    const lessons = await loadLessons();

    res.json(lessons);

});

// Save teacher-created lessons
router.put("/lessons", async (req, res) => {

    if (!Array.isArray(req.body)) {

        return res.status(400).json({

            error: "Lesson array required."

        });

    }

    if (req.body.some(lesson =>
        !lesson ||
        typeof lesson.id !== "string"
    )) {

        return res.status(400).json({
            error: "Invalid lesson data."
        });

    }

    await loadLessons();

    await storage.update("lessons", state => {

        state.items = req.body;

    });

    res.json({

        success: true

    });

});

// Retrieve all student progress
router.get("/progress/all", async (req, res) => {

    const progress = await storage.read("progress");

    res.json(progress);

});

// Retrieve individual student progress
router.get("/students/:id/progress", async (req, res) => {

    const progress = await storage.read("progress");

    res.json(

        progress.filter(record =>
            record.childId === req.params.id
        )

    );

});

// Retrieve lessons assigned to student
router.lessonsFor = async function(userName) {

    const lessons = await loadLessons();

    return lessons.filter(lesson =>

        lesson.assigned?.includes("all") ||

        lesson.assigned?.includes(userName)

    );

};

module.exports = router;