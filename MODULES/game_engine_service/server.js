
const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();

const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());

app.use(express.json());

// JSON file locations
const activitiesPath = path.join(
    __dirname,
    "../game_engine/activities.json"
);

const configPath = path.join(
    __dirname,
    "contentConfig.json"
);

// Read JSON files
function readJSON(filePath) {

    try {

        const data = fs.readFileSync(
            filePath,
            "utf8"
        );

        return JSON.parse(data);

    } catch (error) {

        console.error(
            "Error reading JSON file:",
            error.message
        );

        throw error;
    }
}

// Health check
app.get("/api/health", (req, res) => {

    res.json({
        success: true,
        message: "Sunny Trail service is running!",
        status: "online"
    });

});

// Get game configuration
app.get("/api/config", (req, res) => {

    try {

        const config = readJSON(configPath);

        res.json({
            success: true,
            config: config
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: "Unable to load game configuration."
        });

    }

});

// Get all learning activities
app.get("/api/activities", (req, res) => {

    try {

        const data = readJSON(activitiesPath);

        res.json({
            success: true,
            total: data.activities.length,
            activities: data.activities
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: "Unable to load activities."
        });

    }

});

// Get activity by ID
app.get("/api/activities/:id", (req, res) => {

    try {

        const data = readJSON(activitiesPath);

        const activity = data.activities.find(
            item => item.id === req.params.id
        );

        if (!activity) {

            return res.status(404).json({
                success: false,
                message: "Activity not found."
            });

        }

        res.json({
            success: true,
            activity: activity
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: "Unable to retrieve activity."
        });

    }

});

// Handle unknown routes
app.use((req, res) => {

    res.status(404).json({
        success: false,
        message: "API endpoint not found."
    });

});

// Start server
app.listen(PORT, () => {

    console.log("--------------------------------");

    console.log("🌈 SUNNY TRAIL GAME SERVICE");

    console.log("--------------------------------");

    console.log(
        `Server running at http://localhost:${PORT}`
    );

    console.log(
        "API: http://localhost:3000/api/activities"
    );

});
