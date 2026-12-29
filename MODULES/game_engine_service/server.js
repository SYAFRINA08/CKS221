const express = require("express");
const fs = require("fs");
const path = require("path");

const router = express.Router();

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
router.get("/health", (req, res) => {

    res.json({
        success: true,
        message: "Sunny Trail service is running!",
        status: "online"
    });

});

// Get game configuration
router.get("/config", (req, res) => {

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
router.get("/activities", (req, res) => {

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
router.get("/activities/:id", (req, res) => {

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

module.exports = router;