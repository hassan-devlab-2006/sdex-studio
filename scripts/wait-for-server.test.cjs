const assert = require("node:assert/strict");
const http = require("node:http");
const { waitForServer } = require("../electron/wait-for-server.cjs");

async function main() {
  const quietServer = http.createServer(() => {
    // Deliberately keep the connection open without sending response headers.
  });
  await new Promise((resolve) => quietServer.listen(0, "127.0.0.1", resolve));
  const { port } = quietServer.address();
  const startedAt = Date.now();
  try {
    await assert.rejects(
      waitForServer(`http://127.0.0.1:${port}/`, 250),
      /editor server did not start/,
    );
    const elapsedMs = Date.now() - startedAt;
    assert.ok(elapsedMs < 1500, `server wait took too long: ${elapsedMs}ms`);
    console.log(`waitForServer stopped waiting after ${elapsedMs}ms for an unresponsive server`);
  } finally {
    await new Promise((resolve, reject) => quietServer.close((error) => error ? reject(error) : resolve()));
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
