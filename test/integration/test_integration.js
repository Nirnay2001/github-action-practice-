const assert = require("node:assert/strict");
const test = require("node:test");

function applicationUrl() {
  const url = process.env.APPLICATION_URL;
  assert.ok(url, "APPLICATION_URL environment variable is not set");
  return url.replace(/\/$/, "");
}

test("home page is available", async () => {
  const response = await fetch(applicationUrl());
  const body = await response.text();

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") || "", /text\/html/i);
  assert.match(body.toLowerCase(), /<html/i);
});

test("application assets are available", async () => {
  for (const asset of ["styles.css", "app.js", "course-data.js"]) {
    const response = await fetch(`${applicationUrl()}/${asset}`);

    assert.equal(response.status, 200, `${asset} should be available`);
  }
});
