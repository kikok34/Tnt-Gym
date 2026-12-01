/**
 * Regenerates /version.json and updates the ?v=VERSION cache-busting query
 * on all local CSS and JS references in root HTML files.
 *
 * Usage:
 *   node scripts/update-version.js
 *   (or: npm run release)
 */

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const rootDir = path.resolve(__dirname, "..");

function pad2(n) {
  return String(n).padStart(2, "0");
}

function generateVersion() {
  const now = new Date();
  const timestamp = [
    now.getUTCFullYear(),
    pad2(now.getUTCMonth() + 1),
    pad2(now.getUTCDate()),
    pad2(now.getUTCHours()),
    pad2(now.getUTCMinutes()),
    pad2(now.getUTCSeconds())
  ].join("");

  // Append short git commit hash when running inside a git repository
  try {
    const hash = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      cwd: rootDir,
      stdio: ["ignore", "pipe", "ignore"]
    })
      .toString()
      .trim();
    if (hash) {
      return `${timestamp}-${hash}`;
    }
  } catch (_) {
    // Not a git repo or git not in PATH — timestamp alone is still unique
  }

  return timestamp;
}

function updateHtmlFiles(version) {
  const files = fs
    .readdirSync(rootDir)
    .filter((f) => f.endsWith(".html"))
    .sort();

  const updated = [];

  // Matches local stylesheet and script references:
  //   href="css/style.css" or href="css/style.css?v=..."
  //   src="js/schedule-data.js" or src="js/schedule-data.js?v=..."
  //   src="js/main.js" or src="js/main.js?v=..."
  //   src="js/version-check.js" or src="js/version-check.js?v=..."
  const assetAttrRegex = /((?:href|src)=["'])((?:css|js)\/[a-zA-Z0-9._-]+\.(?:css|js))(?:\?v=[^"']*)?(["'])/g;

  for (const file of files) {
    const filePath = path.join(rootDir, file);
    const original = fs.readFileSync(filePath, "utf8");
    const next = original.replace(assetAttrRegex, `$1$2?v=${version}$3`);

    if (next !== original) {
      fs.writeFileSync(filePath, next, "utf8");
      updated.push(file);
    }
  }

  return updated;
}

function main() {
  const customArg = process.argv[2];
  const version = customArg && /^[a-zA-Z0-9._-]+$/.test(customArg) ? customArg : generateVersion();

  const versionJsonPath = path.join(rootDir, "version.json");
  const versionPayload = JSON.stringify({ version }, null, 2) + "\n";
  fs.writeFileSync(versionJsonPath, versionPayload, "utf8");

  const updatedHtml = updateHtmlFiles(version);
  console.log(`Updated version.json -> ${version}`);
  console.log(`Updated asset query params in ${updatedHtml.length} HTML file(s): ${updatedHtml.join(", ")}`);
}

main();
