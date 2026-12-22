// Judge screenshots for BotArena: serve game/ on localhost, render each
// shots.json scene in headless Chromium at 1280x800, shrink to JPEG under
// the 262144-byte dossier cap. Scenes are deterministic (?shot=...), so
// re-running always produces the same four frames.
// Usage: node tools/shots.mjs
import { createServer } from "node:http";
import { readFile, stat, rm } from "node:fs/promises";
import { execFileSync, spawn } from "node:child_process";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const repo = fileURLToPath(new URL("..", import.meta.url));
const gameRoot = join(repo, "game");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };

const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url || "/", "http://x").pathname);
    if (path === "/") path = "/index.html";
    const body = await readFile(join(gameRoot, normalize(path).replace(/^(\.\.[/\\])+/, "")));
    res.writeHead(200, { "content-type": mime[extname(path)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const chrome = join(
  homedir(),
  ".cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell",
);

function runChrome(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(chrome, args, { stdio: "ignore" });
    const timer = setTimeout(() => { p.kill(); reject(new Error("chrome timeout")); }, 60000);
    p.on("exit", (code) => {
      clearTimeout(timer);
      code === 0 ? resolve() : reject(new Error("chrome exit " + code));
    });
  });
}

const shots = JSON.parse(await readFile(join(repo, "shots.json"), "utf8"));
for (const shot of shots) {
  const outJpg = join(repo, "screenshots", shot.name);
  const png = outJpg.replace(/\.jpg$/, ".png");
  await runChrome([
    "--disable-gpu", "--no-sandbox", "--no-proxy-server", "--hide-scrollbars",
    "--window-size=1280,800", "--timeout=15000", `--screenshot=${png}`,
    `http://127.0.0.1:${port}/${shot.query}`,
  ]);
  let done = false;
  for (const q of [4, 6, 8, 11, 14]) {
    execFileSync("ffmpeg", ["-y", "-v", "error", "-i", png, "-q:v", String(q), outJpg]);
    const { size } = await stat(outJpg);
    if (size <= 250000) {
      await rm(png, { force: true });
      console.log(shot.name, size, "bytes q=" + q);
      done = true;
      break;
    }
  }
  if (!done) throw new Error(shot.name + " still over the 262144-byte cap");
}
server.close();
