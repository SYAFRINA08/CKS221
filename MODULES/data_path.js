// One place that says where the saved JSON files live and how they are written
const fs = require("fs");
const path = require("path");

const dataPath = file => path.join(__dirname, "progress_tracker_service", file);

// Write to a temporary file first, so a crash cannot leave a half-written file
dataPath.saveJson = (file, value) => {
  fs.writeFileSync(file + ".tmp", JSON.stringify(value, null, 2));
  fs.renameSync(file + ".tmp", file);
};

module.exports = dataPath;
