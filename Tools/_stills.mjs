import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const tracks = JSON.parse(readFileSync("Web/tracks.json"));
mkdirSync(".freebuff/shots", { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
await page.goto("http://127.0.0.1:8170/Web/?render");
await page.waitForFunction(() => window.renderShot !== undefined, null, { timeout: 120000 });

const shots = JSON.parse(process.argv[2]);
for (const [n, v, k] of shots) {
  const cues = tracks[n - 1].cues.filter((c) => c[4] === v);
  const start = cues[0][0],
    end = cues.at(-1)[1];
  const t = start + (end - start) * k;
  const data = await page.evaluate((args) => window.renderShot(...args), [n - 1, t]);
  writeFileSync(`.freebuff/shots/${n}_${v}_${k}.jpg`, Buffer.from(data.split(",")[1], "base64"));
  console.log(`${n}:${v} k=${k} t=${t.toFixed(2)}`);
}
await browser.close();
