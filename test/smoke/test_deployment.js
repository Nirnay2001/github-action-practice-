const assert = require("node:assert/strict");
const test = require("node:test");

function applicationUrl() {
  const url = process.env.APPLICATION_URL;
  assert.ok(url, "APPLICATION_URL environment variable is not set");
  return url.replace(/\/$/, "");
}

test("deployment is live", async () => {
  const response = await fetch(applicationUrl());

  assert.equal(response.status, 200);
});
