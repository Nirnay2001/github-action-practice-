const { Transform } = require("node:stream");

const statusByEvent = {
  "test:pass": "passed",
  "test:fail": "failed",
  "test:skip": "skipped",
  "test:todo": "todo",
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function getErrorText(error) {
  if (!error) return "";
  if (typeof error === "string") return error;
  return [error.message, error.stack].filter(Boolean).join("\n") || JSON.stringify(error);
}

class HtmlReporter extends Transform {
  constructor() {
    super({ writableObjectMode: true });
    this.tests = [];
  }

  _transform(event, _encoding, callback) {
    const status = statusByEvent[event.type];
    if (status) {
      const data = event.data || {};
      const details = data.details || {};
      this.tests.push({
        name: data.name || "Unnamed test",
        status,
        duration: details.duration_ms,
        error: getErrorText(details.error),
      });
    }

    callback();
  }

  _flush(callback) {
    const counts = this.tests.reduce((totals, test) => {
      totals[test.status] += 1;
      return totals;
    }, { passed: 0, failed: 0, skipped: 0, todo: 0 });

    const rows = this.tests.map((test) => {
      const duration = Number.isFinite(test.duration) ? `${test.duration.toFixed(2)} ms` : "n/a";
      const error = test.error
        ? `<details><summary>View error</summary><pre>${escapeHtml(test.error)}</pre></details>`
        : "";

      return `<tr>
        <td><span class="status ${test.status}">${test.status}</span></td>
        <td>${escapeHtml(test.name)}${error}</td>
        <td>${duration}</td>
      </tr>`;
    }).join("\n");

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Test Report</title>
  <style>
    :root { color-scheme: light dark; font: 16px/1.5 system-ui, sans-serif; }
    body { margin: 0 auto; max-width: 1000px; padding: 2rem 1rem; }
    h1 { margin-bottom: 0.25rem; }
    .generated { color: #777; margin-top: 0; }
    .summary { display: flex; flex-wrap: wrap; gap: 0.75rem; margin: 1.5rem 0; }
    .summary span, .status { border-radius: 0.35rem; padding: 0.2rem 0.55rem; }
    .passed { background: #d1fae5; color: #065f46; }
    .failed { background: #fee2e2; color: #991b1b; }
    .skipped, .todo { background: #e5e7eb; color: #374151; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border-bottom: 1px solid #8886; padding: 0.75rem; text-align: left; vertical-align: top; }
    th:last-child, td:last-child { white-space: nowrap; }
    pre { overflow: auto; white-space: pre-wrap; }
  </style>
</head>
<body>
  <h1>Test Report</h1>
  <p class="generated">Generated ${new Date().toISOString()}</p>
  <div class="summary" aria-label="Test totals">
    <span class="passed">${counts.passed} passed</span>
    <span class="failed">${counts.failed} failed</span>
    <span class="skipped">${counts.skipped} skipped</span>
    <span class="todo">${counts.todo} todo</span>
  </div>
  <table>
    <thead><tr><th>Status</th><th>Test</th><th>Duration</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="3">No tests were reported.</td></tr>'}</tbody>
  </table>
</body>
</html>
`;

    this.push(html);
    callback();
  }
}

module.exports = HtmlReporter;
