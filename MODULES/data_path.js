// One place that says where the saved JSON files live
const path = require("path");
module.exports = file => path.join(__dirname, "progress_tracker_service", file);
