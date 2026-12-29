// Portraits of the maps of Judges, taken from the figures themselves: node Tools/caras.mjs  ->  Web/Caras.webp
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
const server = spawn("python3", ["-u", "Tools/web.py", "--port", "8391"], { stdio: ["ignore", "pipe", "ignore"] });
const url = await new Promise((ok) => server.stdout.on("data", (d) => { const m = String(d).match(/http:\S+/); if (m) ok(m[0]); }));
const exe = [process.env.CHROME_BIN, "/usr/bin/chromium", "/usr/bin/google-chrome"].find((p) => p && existsSync(p));
const browser = await chromium.launch({ ...(exe && { executablePath: exe }), args: ["--use-angle=gl-egl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] });
try {
  const p = await browser.newPage();
  p.on("pageerror", (e) => console.error(e.message));
  await p.goto(url + "jueces.html?render");
  await p.waitForFunction(() => window.listo, null, { timeout: 60000 });
  const d = await p.evaluate(() => jueces.retratos());
  writeFileSync(new URL("../Web/Caras.webp", import.meta.url), Buffer.from(d.split(",")[1], "base64"));
  console.log("Web/Caras.webp");
} finally {
  await browser.close();
  server.kill();
}
