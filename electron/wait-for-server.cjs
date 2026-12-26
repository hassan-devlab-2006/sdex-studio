const http = require("node:http");

function waitForServer(url, timeoutMs = 30000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    let settled = false;
    let retryTimer = null;
    let deadlineTimer = null;
    let request = null;

    const finish = (error) => {
      if (settled) return;
      settled = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (deadlineTimer) clearTimeout(deadlineTimer);
      if (error && request && !request.destroyed) request.destroy();
      if (error) reject(error);
      else resolve(true);
    };

    const tick = () => {
      if (settled) return;
      const remaining = timeoutMs - (Date.now() - startedAt);
      if (remaining <= 0) {
        finish(new Error("the editor server did not start"));
        return;
      }

      let current;
      try {
        current = http.get(url, (response) => {
          response.resume();
          finish();
        });
      } catch {
        retryTimer = setTimeout(tick, Math.min(250, remaining));
        return;
      }
      request = current;
      current.setTimeout(Math.max(1, Math.min(2000, remaining)), () => {
        current.destroy(new Error("the editor server did not respond in time"));
      });
      current.on("error", () => {
        if (settled) return;
        if (request === current) request = null;
        const timeLeft = timeoutMs - (Date.now() - startedAt);
        if (timeLeft <= 0) finish(new Error("the editor server did not start"));
        else retryTimer = setTimeout(tick, Math.min(250, timeLeft));
      });
    };

    deadlineTimer = setTimeout(() => finish(new Error("the editor server did not start")), Math.max(0, timeoutMs));
    tick();
  });
}

module.exports = { waitForServer };
