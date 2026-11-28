import { spawn } from "node:child_process";

const procs = [];
function launch(name, args) {
  const isWin = process.platform === "win32";
  const cmd = isWin ? "npm.cmd" : "npm";
  const child = spawn(cmd, args, { stdio: "inherit", shell: isWin });
  child.on("exit", (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  procs.push(child);
}

launch("api", ["--workspace=@hearthroot/api", "run", "dev"]);
launch("web", ["--workspace=@hearthroot/web", "run", "dev"]);

function shutdown() {
  for (const p of procs) {
    try { p.kill(); } catch {}
  }
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
