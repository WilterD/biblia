// Render each shot against the recorded line duration. Auto-starts local server if needed.
import { chromium } from "playwright";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";

function resolveBrowserOptions() {
  const candidates = [
    process.env.CHROME_BIN,
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
  ].filter(Boolean);
  const executablePath = candidates.find((p) => existsSync(p));
  return {
    ...(executablePath ? { executablePath } : {}),
    args: ["--enable-unsafe-swiftshader"],
  };
}

async function ensureServer(baseUrl) {
  try {
    const res = await fetch(baseUrl);
    if (res.ok) return { url: baseUrl, stop: () => {} };
  } catch {
    // Auto-start embedded Python server when port 8170 is not already active
  }
  const proc = spawn("python3", ["-u", "Tools/web.py", "--port", "8170"], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const url = await new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(
      () => reject(new Error("Timeout iniciando Tools/web.py")),
      8000,
    );
    proc.stdout.on("data", (chunk) => {
      buf += chunk.toString();
      const m = buf.match(/http:\/\/127\.0\.0\.1:\d+\/Web\//);
      if (m) {
        clearTimeout(timer);
        resolve(m[0]);
      }
    });
    proc.on("exit", (code) => {
      clearTimeout(timer);
      reject(
        new Error(`Tools/web.py terminó prematuramente con código ${code}`),
      );
    });
  });
  return { url, stop: () => proc.kill("SIGTERM") };
}

const tracks = JSON.parse(readFileSync("Web/tracks.json"));
const story = JSON.parse(readFileSync("Web/story.json"));
const dir = mkdtempSync("/tmp/uz-");
console.log(dir);
const server = await ensureServer("http://127.0.0.1:8170/Web/");
const browser = await chromium.launch(resolveBrowserOptions());
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await page.goto(server.url + "?render");
  await page.waitForFunction(() => window.renderShot !== undefined);
  const sample = process.argv.includes("--sample");
  const fps = sample ? 18 : 15,
    files = [];
  for (const [i, [ref]] of story.entries()) {
    if (sample && ![1, 37].includes(i)) continue;
    const wav = "Web/Line" + i + ".mp3";
    const cues = tracks[i].cues.filter(
      (c) => !sample || (i === 1 ? [9, 10] : [2, 3]).includes(c[4]),
    );
    const origin = cues[0][0];
    const frames = Math.ceil((cues.at(-1)[1] - origin + 0.14) * fps);
    const timestamp = (t) =>
      new Date(t * 1000).toISOString().slice(11, 23).replace(".", ",");
    const subtitles = cues
      .map(
        ([start, end, speaker, text, verse], j) =>
          j +
          1 +
          "\n" +
          timestamp(start - origin) +
          " --> " +
          timestamp(end - origin) +
          "\nJob " +
          (i + 1) +
          ":" +
          verse +
          " · " +
          speaker +
          "\n" +
          text +
          "\n",
      )
      .join("\n");
    writeFileSync(dir + "/voice.srt", subtitles);
    for (let f = 0; f < frames; f++) {
      const data = await page.evaluate(
        (args) => window.renderShot(...args),
        [i, origin + f / fps],
      );
      writeFileSync(
        dir + "/" + f + ".jpg",
        Buffer.from(data.split(",")[1], "base64"),
      );
    }
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-framerate",
      String(fps),
      "-i",
      dir + "/%d.jpg",
      "-ss",
      String(origin),
      "-i",
      wav,
      "-vf",
      `subtitles=${dir}/voice.srt:force_style='FontSize=16,MarginV=25,Outline=1'`,
      "-af",
      "apad",
      "-t",
      String(frames / fps),
      "-pix_fmt",
      "yuv420p",
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      dir + "/" + i + ".mp4",
    ]);
    files.push("file '" + i + ".mp4'");
    console.log(ref);
  }
  writeFileSync(dir + "/list", files.join("\n"));
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "concat",
    "-i",
    dir + "/list",
    "-c",
    "copy",
    "-movflags",
    "+faststart",
    dir + "/Job.mp4",
  ]);
} finally {
  await browser.close();
  server.stop();
}
