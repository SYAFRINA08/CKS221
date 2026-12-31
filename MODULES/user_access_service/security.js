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

// Verify ownership of progress records.
// A student may only send their own results. A teacher may send results that
// are still waiting on a shared tablet.
function requireOwnProgress(req, res, next) {

    const user = req.session.user;

    const records = req.body?.records;

    if (!Array.isArray(records)) {

        return res.status(400).json({
            message: "Invalid progress records."
        });

    }

    if (records.some(record => !record || !record.attemptId || !record.childId)) {

        return res.status(400).json({
            message: "Invalid progress records."
        });

    }

    if (user.role !== "Teacher" &&
        records.some(record => record.childId !== user.userName)) {

        return res.status(403).json({
            message: "You may only sync your own progress."
        });

    }

    next();

}

module.exports = {
    requirePageRole,
    requireOwnProgress
};