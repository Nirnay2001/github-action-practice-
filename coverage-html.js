const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = __dirname;
const coverageDirectory = path.join(root, "coverage");
const lcovPath = path.join(coverageDirectory, "lcov.info");
const reportPath = path.join(coverageDirectory, "index.html");

function parseLcov(contents) {
  return contents.split("end_of_record").filter((block) => block.trim()).map((block) => {
    const record = {
      source: "",
      lines: [],
      linesFound: 0,
      linesHit: 0,
      functionsFound: 0,
      functionsHit: 0,
      branchesFound: 0,
      branchesHit: 0,
    };

    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("SF:")) {
        record.source = line.slice(3);
      } else if (line.startsWith("DA:")) {
        const [number, count] = line.slice(3).split(",").map(Number);
        record.lines.push({ number, count });
      } else if (line.startsWith("LF:")) {
        record.linesFound = Number(line.slice(3));
      } else if (line.startsWith("LH:")) {
        record.linesHit = Number(line.slice(3));
      } else if (line.startsWith("FNF:")) {
        record.functionsFound = Number(line.slice(4));
      } else if (line.startsWith("FNH:")) {
        record.functionsHit = Number(line.slice(4));
      } else if (line.startsWith("BRF:")) {
        record.branchesFound = Number(line.slice(4));
      } else if (line.startsWith("BRH:")) {
        record.branchesHit = Number(line.slice(4));
      }
    }

    return record;
  }).filter((record) => record.source);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function formatPercent(hit, total) {
  return total ? `${((hit / total) * 100).toFixed(1)}%` : "n/a";
}

function formatCoverage(hit, total) {
  return `${hit}/${total} (${formatPercent(hit, total)})`;
}

function getTotals(records) {
  return records.reduce((summary, record) => ({
    linesFound: summary.linesFound + record.linesFound,
    linesHit: summary.linesHit + record.linesHit,
    functionsFound: summary.functionsFound + record.functionsFound,
    functionsHit: summary.functionsHit + record.functionsHit,
    branchesFound: summary.branchesFound + record.branchesFound,
    branchesHit: summary.branchesHit + record.branchesHit,
  }), {
    linesFound: 0,
    linesHit: 0,
    functionsFound: 0,
    functionsHit: 0,
    branchesFound: 0,
    branchesHit: 0,
  });
}

function resolveSource(source) {
  const filePath = path.resolve(root, source.replace(/[\\/]/g, path.sep));
  const relativePath = path.relative(root, filePath);
  if (relativePath === ".." || relativePath.startsWith(`..${path.sep}`) || path.isAbsolute(relativePath)) {
    throw new Error(`Coverage source is outside the project: ${source}`);
  }
  return { filePath, relativePath };
}

function renderFile(record, index) {
  const { filePath, relativePath } = resolveSource(record.source);
  const sourceLines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  const lineHits = new Map(record.lines.map(({ number, count }) => [number, count]));
  const codeRows = sourceLines.map((sourceLine, lineIndex) => {
    const lineNumber = lineIndex + 1;
    const count = lineHits.get(lineNumber);
    const state = count === undefined ? "not-counted" : count > 0 ? "covered" : "uncovered";
    const hits = count === undefined ? "" : count;
    return `<tr class="${state}"><td class="line-number">${lineNumber}</td><td class="hits">${hits}</td><td><code>${escapeHtml(sourceLine)}</code></td></tr>`;
  }).join("\n");

  return `<section id="file-${index}">
    <h2>${escapeHtml(relativePath)}</h2>
    <p>${formatPercent(record.linesHit, record.linesFound)} lines · ${formatPercent(record.functionsHit, record.functionsFound)} functions · ${formatPercent(record.branchesHit, record.branchesFound)} branches</p>
    <div class="source"><table><tbody>${codeRows}</tbody></table></div>
  </section>`;
}

function createReport(records) {
  const totals = getTotals(records);
  const fileRows = records.map((record, index) => {
    const { relativePath } = resolveSource(record.source);
    return `<tr><td><a href="#file-${index}">${escapeHtml(relativePath)}</a></td><td>${formatPercent(record.linesHit, record.linesFound)}</td><td>${formatPercent(record.functionsHit, record.functionsFound)}</td><td>${formatPercent(record.branchesHit, record.branchesFound)}</td></tr>`;
  }).join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Code Coverage Report</title>
  <style>
    :root { color-scheme: light dark; font: 15px/1.5 system-ui, sans-serif; }
    body { margin: 0 auto; max-width: 1100px; padding: 2rem 1rem; }
    h1 { margin-bottom: 0.25rem; }
    .note { color: #777; }
    .summary, .files, .source table { border-collapse: collapse; width: 100%; }
    th, td { border-bottom: 1px solid #8886; padding: 0.5rem; text-align: left; }
    .summary { margin: 1rem 0 2rem; }
    .summary th { width: 25%; }
    section { margin-top: 2rem; }
    .source { border: 1px solid #8886; max-height: 600px; overflow: auto; }
    .source td { padding: 0 0.5rem; }
    .line-number, .hits { color: #777; text-align: right; user-select: none; }
    .line-number { min-width: 3rem; }
    .hits { min-width: 2.5rem; }
    code { display: block; min-width: max-content; white-space: pre; }
    .covered { background: #d1fae5; color: #065f46; }
    .uncovered { background: #fee2e2; color: #991b1b; }
    .not-counted { background: transparent; }
  </style>
</head>
<body>
  <h1>Code Coverage Report</h1>
  <p class="note">Generated ${new Date().toISOString()}. Coverage includes source files loaded by the test run.</p>
  <table class="summary">
    <tbody>
      <tr><th>Lines</th><td>${totals.linesHit} / ${totals.linesFound} (${formatPercent(totals.linesHit, totals.linesFound)})</td></tr>
      <tr><th>Functions</th><td>${totals.functionsHit} / ${totals.functionsFound} (${formatPercent(totals.functionsHit, totals.functionsFound)})</td></tr>
      <tr><th>Branches</th><td>${totals.branchesHit} / ${totals.branchesFound} (${formatPercent(totals.branchesHit, totals.branchesFound)})</td></tr>
    </tbody>
  </table>
  <table class="files">
    <thead><tr><th>File</th><th>Lines</th><th>Functions</th><th>Branches</th></tr></thead>
    <tbody>${fileRows || '<tr><td colspan="4">No source files were covered.</td></tr>'}</tbody>
  </table>
  ${records.map(renderFile).join("\n")}
</body>
</html>
`;
}

function printCoverageSummary(records) {
  const rows = records.map((record) => ({
    File: resolveSource(record.source).relativePath,
    Lines: formatCoverage(record.linesHit, record.linesFound),
    Functions: formatCoverage(record.functionsHit, record.functionsFound),
    Branches: formatCoverage(record.branchesHit, record.branchesFound),
  }));
  const totals = getTotals(records);

  rows.push({
    File: "All files",
    Lines: formatCoverage(totals.linesHit, totals.linesFound),
    Functions: formatCoverage(totals.functionsHit, totals.functionsFound),
    Branches: formatCoverage(totals.branchesHit, totals.branchesFound),
  });

  console.log("\nCoverage summary:");
  console.table(rows);
}

fs.mkdirSync(coverageDirectory, { recursive: true });

const testRun = spawnSync(process.execPath, [
  "--experimental-test-coverage",
  "--test",
  "--test-reporter=lcov",
  "--test-reporter-destination=coverage/lcov.info",
], { cwd: root, stdio: "inherit" });

if (testRun.error) {
  throw testRun.error;
}

const records = parseLcov(fs.readFileSync(lcovPath, "utf8"));
fs.writeFileSync(reportPath, createReport(records));
printCoverageSummary(records);
console.log(`HTML coverage report written to ${path.relative(root, reportPath)}`);

process.exitCode = testRun.status === null ? 1 : testRun.status;
