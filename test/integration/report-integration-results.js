const fs = require("node:fs");

function main() {
  const tapFile = process.argv[2];

  // Node's test runner can discover every .js file in a directory. Treat
  // invocation without a TAP file as a helper-only no-op instead of a failure.
  if (!tapFile) {
    return;
  }

  if (!fs.existsSync(tapFile)) {
    throw new Error(`TAP results file not found: ${tapFile}`);
  }

  const tap = fs.readFileSync(tapFile, "utf8").replace(/\0/g, "").replace(/^\uFEFF/, "");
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

  const passed = results.filter((result) => result.passed).length;
  const failed = results.length - passed;

  console.log("Integration Test Results");
  console.log("");
  console.log("Test".padEnd(50) + "Result");
  console.log("-".repeat(50) + "------");
  for (const result of results) {
    console.log(result.name.padEnd(50) + (result.passed ? "PASS" : "FAIL"));
  }
  console.log("");
  console.log(`Passed: ${passed}  Failed: ${failed}  Total: ${results.length}`);

  if (process.env.GITHUB_STEP_SUMMARY) {
    function escapeTableCell(value) {
      return value.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
    }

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
  }
}

main();
