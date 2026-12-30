import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const standaloneRoot = path.resolve(process.cwd(), ".next", "standalone");
const entry = path.join(standaloneRoot, "server.js");
if (!fs.existsSync(entry)) {
  process.stderr.write(`The standalone server is missing at ${entry}. Run npm run build first.\n`);
  process.exit(1);
}

// output:standalone must be launched from its own directory: that is where Next resolves
// .next/static and public. Keep the historical port, but allow CI and local runs to override it.
const child = spawn(process.execPath, [entry], {
  cwd: standaloneRoot,
  env: {
    ...process.env,
    PORT: process.env.PORT || "3100",
    HOSTNAME: process.env.FORGE_HOSTNAME || "127.0.0.1",
  },
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("error", (error) => {
  process.stderr.write(`Could not start the standalone server: ${error.message}\n`);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  if (signal) process.exit(signal === "SIGINT" ? 130 : 143);
  else process.exit(code ?? 1);
});
