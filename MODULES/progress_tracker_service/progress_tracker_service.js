const express = require("express");
const storage = require("../storage");

const router = express.Router();

// Validate numerical records
const isCount = n =>
    Number.isFinite(n) && n >= 0;

// Verify progress ownership
function isAllowed(record, user, studentIds) {

    return !!record &&
        typeof record.attemptId === "string" &&
        record.attemptId !== "" &&
        studentIds.has(record.childId) &&
        (
            user.role === "Teacher" ||
            record.childId === user.userName
        ) &&
        isCount(record.score) &&
        isCount(record.mistakes) &&
        isCount(record.timestamp);

}

// Synchronize progress with database
router.post("/sync", async (req, res) => {

    const { records } = req.body || {};

    if (!Array.isArray(records)) {

        return res.status(400).json({

            error: "Records array required."

        });

    }

    // Retrieve registered students
    const users = await storage.read("users");

    const studentIds = new Set(

        users.filter(user => user.role === "Student")

            .map(user => user.userName)

    );

    // Save records using transaction
    const result = await storage.update(

        "progress",

        existing => {

            const existingIds = new Map(

                existing.map(record => [
                    record.attemptId,
                    record
                ])

            );

            const accepted = [];

            let addedCount = 0;

            for (const record of records) {

                if (!isAllowed(
                    record,
                    req.session.user,
                    studentIds
                )) continue;

                const previous = existingIds.get(
                    record.attemptId
                );

                // Avoid duplicate progress records
                if (previous) {

                    if (previous.childId === record.childId) {

                        accepted.push(record.attemptId);

                    }

                    continue;

                }

                const saved = {

                    ...record,

                    syncStatus: "synced",

                    syncedAt: new Date().toISOString()

                };

                existing.push(saved);

                existingIds.set(
                    record.attemptId,
                    saved
                );

                accepted.push(record.attemptId);

                addedCount++;

            }

            return {

                success: true,

                synced: addedCount,

                accepted,

                total: existing.length

            };

        }

    );

    console.log(

        `[ProgressTrackerService] synced ${result.synced} records`

    );

    res.json(result);

});

// Retrieve all synchronized progress
router.get("/all", async (req, res) => {

    const progress = await storage.read("progress");

    res.json(progress);

});

module.exports = router;