// Login rate limiting
const limits = new Map();
const WINDOW = 5 * 60 * 1000;

function consume(key, max) {

    const now = Date.now();

    for (const [id, entry] of limits) {

        if (entry.expires <= now) {
            limits.delete(id);
        }

    }

    let entry = limits.get(key);

    if (!entry) {

        entry = {
            count: 0,
            expires: now + WINDOW
        };

        limits.set(key, entry);

    }

    if (entry.count >= max) {

        return false;

    }

    entry.count++;

    return true;

}

// Limit repeated login attempts
function limitLogin(req, res, next) {

    const ip = req.ip;

    const username = String(
        req.body?.username || ""
    ).trim().toLowerCase().slice(0, 64);

    if (
        !consume("ip:" + ip, 60) ||
        !consume("account:" + ip + ":" + username, 10)
    ) {

        res.set("Retry-After", "300");

        return res.status(429).json({
            message: "Too many login attempts. Please try again in 5 minutes."
        });

    }

    next();

}

// Protect front-end pages based on role
function requirePageRole(role) {

    return function(req, res, next) {

        res.set("Cache-Control", "no-store");

        if (req.session?.user?.role !== role) {

            return res.redirect(
                "/MODULES/user_access/user_access.html"
            );

        }

        next();

    };

}

// Verify ownership of progress records
function requireOwnProgress(req, res, next) {

    const user = req.session.user;

    const records = req.body?.records;

    if (!Array.isArray(records)) {

        return res.status(400).json({
            message: "Invalid progress records."
        });

    }

    if (records.some(record =>
        !record || record.childId !== user.userName
    )) {

        return res.status(403).json({
            message: "You may only sync your own progress."
        });

    }

    next();

}

module.exports = {
    limitLogin,
    requirePageRole,
    requireOwnProgress
};