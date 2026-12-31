const fs = require("fs");
const dataPath = require("./data_path");

// PostgreSQL connection
const pool = process.env.DATABASE_URL
    ? new (require("pg").Pool)({
        connectionString: process.env.DATABASE_URL
    })
    : null;

const keys = ["users", "lessons", "progress"];

// Read JSON files
function readJSON(file, fallback) {

    if (!fs.existsSync(file)) return fallback;

    const content = fs.readFileSync(file, "utf8");

    return content.trim()
        ? JSON.parse(content)
        : fallback;

}

// Retrieve existing local data
function readLocal(key) {

    if (key === "users") {

        return require("./user_access_service/users");

    }

    if (key === "progress") {

        return readJSON(
            dataPath("progress_data.json"),
            []
        );

    }

    if (key === "lessons") {

        const items = readJSON(
            dataPath("lessons.json"),
            null
        );

        let imported = [];

        if (items !== null) {

            try {

                imported = readJSON(
                    dataPath("games_imported.txt"),
                    []
                );

            } catch (error) {

                imported = [
                    "number-forest",
                    "word-valley",
                    "puzzle-lake",
                    "colour-garden"
                ];

            }

        }

        return {
            items: items ?? [],
            imported
        };

    }

    throw new Error("Unknown storage key.");

}

// Save data locally when PostgreSQL is not configured
function writeLocal(key, value) {

    if (key === "progress") {

        dataPath.saveJson(
            dataPath("progress_data.json"),
            value
        );

    } else if (key === "lessons") {

        dataPath.saveJson(
            dataPath("lessons.json"),
            value.items
        );

        dataPath.saveJson(
            dataPath("games_imported.txt"),
            value.imported
        );

    } else {

        throw new Error("Unsupported local write.");

    }

}

// Initialize database
async function init() {

    if (!pool) {

        console.log("Using local JSON storage.");
        return;

    }

    await pool.query(`
        CREATE TABLE IF NOT EXISTS ppdk_data (
            name TEXT PRIMARY KEY,
            payload JSONB NOT NULL
        )
    `);

    const client = await pool.connect();

    try {

        await client.query("BEGIN");

        for (const key of keys) {

            const existing = await client.query(
                "SELECT name FROM ppdk_data WHERE name = $1",
                [key]
            );

            if (existing.rowCount === 0) {

                await client.query(
                    `INSERT INTO ppdk_data (name, payload)
                     VALUES ($1, $2::jsonb)
                     ON CONFLICT (name) DO NOTHING`,
                    [
                        key,
                        JSON.stringify(readLocal(key))
                    ]
                );

            }

        }

        await client.query("COMMIT");

        console.log("PostgreSQL database connected.");

    } catch (error) {

        await client.query("ROLLBACK");

        throw error;

    } finally {

        client.release();

    }

}

// Retrieve data
async function read(key) {

    if (!pool) return readLocal(key);

    const result = await pool.query(
        "SELECT payload FROM ppdk_data WHERE name = $1",
        [key]
    );

    if (!result.rowCount) {

        throw new Error(
            "Storage has not been initialized."
        );

    }

    return result.rows[0].payload;

}

// Update data using database transaction
async function update(key, change) {

    if (!pool) {

        const value = readLocal(key);
        const before = JSON.stringify(value);

        const result = change(value);

        if (before !== JSON.stringify(value)) {

            writeLocal(key, value);

        }

        return result;

    }

    const client = await pool.connect();

    try {

        await client.query("BEGIN");

        const response = await client.query(
            `SELECT payload FROM ppdk_data
             WHERE name = $1 FOR UPDATE`,
            [key]
        );

        if (!response.rowCount) {

            throw new Error("Missing storage data.");

        }

        const value = response.rows[0].payload;
        const before = JSON.stringify(value);

        const result = change(value);

        if (before !== JSON.stringify(value)) {

            await client.query(
                `UPDATE ppdk_data
                 SET payload = $2::jsonb
                 WHERE name = $1`,
                [key, JSON.stringify(value)]
            );

        }

        await client.query("COMMIT");

        return result;

    } catch (error) {

        await client.query("ROLLBACK");

        throw error;

    } finally {

        client.release();

    }

}

module.exports = {
    init,
    read,
    update
};