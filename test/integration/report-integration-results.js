const fs = require("node:fs");

const tapFile = process.argv[2];

if (!tapFile) {
  throw new Error("A TAP results file is required.");
}

if (!fs.existsSync(tapFile)) {
  throw new Error(`TAP results file not found: ${tapFile}`);
}

const tap = fs.readFileSync(tapFile, "utf8");
const results = [];

for (const line of tap.split(/\r?\n/)) {
  const match = line.match(/^(not ok|ok)\s+\d+\s+-\s+(.+)$/);
  if (match) {
    results.push({
      name: match[2].trim(),
      passed: match[1] === "ok",
    });
  }
}

function escapeTableCell(value) {
  return value.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

const passed = results.filter((result) => result.passed).length;
const failed = results.length - passed;
const rows = results.map((result) =>
  `| ${escapeTableCell(result.name)} | ${result.passed ? "PASS" : "FAIL"} |`
);

const summary = [
  "## Integration Test Results",
  "",
  `**Passed:** ${passed} &nbsp;&nbsp; **Failed:** ${failed} &nbsp;&nbsp; **Total:** ${results.length}`,
  "",
  "| Test | Result |",
  "|---|---|",
  ...(rows.length > 0 ? rows : ["| No test results found | FAIL |"]),
  "",
].join("\n");

fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
