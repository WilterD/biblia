import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";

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
    args: [
      // the machine's GPU when there is one, software rendering otherwise
      "--use-angle=gl-egl",
      "--ignore-gpu-blocklist",
      "--enable-unsafe-swiftshader",
      "--autoplay-policy=no-user-gesture-required",
    ],
  };
}

async function ensureServer(baseUrl) {
  try {
    const res = await fetch(baseUrl);
    if (res.ok) return { url: baseUrl, stop: () => {} };
  } catch {
    // Auto-start embedded Python server when port 8170 is not already active
  }
  const proc = spawn("python3", ["-u", "Tools/web.py", "--port", "8193"], {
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
  return {
    url,
    stop: () => proc.kill("SIGTERM"),
  };
}

const tracks = JSON.parse(readFileSync("Web/tracks.json"));
const direction = JSON.parse(readFileSync("Web/direction.json"));
assert.equal(tracks.length, 42);
assert.deepEqual(
  direction.map((d) => d.chapter),
  tracks.map((_, i) => i + 1),
);
const server = await ensureServer("http://127.0.0.1:8193/Web/");
const browser = await chromium.launch(resolveBrowserOptions());
const errors = [];

async function open(progress) {
  const context = await browser.newContext({ viewport: { width: 640, height: 400 } });
  const page = await context.newPage();
  page.on("console", (msg) => msg.type() === "error" && console.log(msg.text()));
  page.on("pageerror", (e) => errors.push(e) && console.error(e));
  if (progress !== undefined)
    await page.addInitScript((p) => {
      if (!sessionStorage.seeded) {
        sessionStorage.seeded = 1;
        localStorage.setItem("uz.bll.job", p);
      }
    }, String(progress));
  await page.goto(server.url);
  const state = (s) =>
    page.waitForSelector('body[data-state^="' + s + '"]', { timeout: 60000 });
  await state("title");
  return { page, state, context };
}
async function hold(page, keys, until) {
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForFunction(until, null, { timeout: 60000 });
  for (const k of keys) await page.keyboard.up(k);
}

// Before the trial Job walks his estate, cares for it and kisses his wife
async function estate() {
  const { page, state, context } = await open();
  assert.equal(await page.innerText("#next"), "Comenzar");
  await page.click("#next");
  await state("walk-0-");
  assert.match(await page.innerText("#context"), /Explora la hacienda de Job/);
  await page.keyboard.press("v");
  await page.keyboard.press("Space");
  await state("walk-0-true-true");
  await page.keyboard.press("v");
  await state("walk-0-false-false");
  await hold(page, ["w", "a"], () => {
    const b = document.querySelector("#next");
    return !b.hidden && b.textContent.includes("Compartir un momento en familia");
  });
  await page.keyboard.press("e");
  await page.waitForFunction(() => document.querySelector("#goal").textContent.includes("1 de 8"));
  assert.match(await page.innerText("#context"), /Diez hijos/);
  await page.waitForFunction(() => !document.querySelector("#next").hidden, null, { timeout: 180000 });
  await page.click("#begin");
  await state("film-0-");
  await page.click("#pause");
  await page.click("#settings");
  await page.selectOption("#voiceLang","en");
  await page.selectOption("#textLang","en");
  await page.click("form button");
  await page.waitForFunction(()=>document.querySelector("audio").readyState>=1);
  assert.match(await page.innerText("p"),/Narrator/);
  assert.match(await page.locator("audio").evaluate(a=>a.src),/English0.mp3/);
  await page.locator("audio").evaluate(a=>{a.currentTime=a.duration-.3});
  await page.waitForFunction(()=>document.querySelector("#goal").textContent.includes("1:22 "));
  await page.click("#forward");
  await state("film-1-");
  await page.waitForFunction(()=>document.querySelector("#goal").textContent.includes("2:1 "));
  await page.click("#previous");
  await page.waitForFunction(()=>document.querySelector("#goal").textContent.includes("1:22 "));
  assert(await page.locator("audio").evaluate(a=>a.paused));
  await page.click("#pause");
  await page.waitForFunction(()=>!document.querySelector("audio").paused);
  await page.click("#forward");
  await page.waitForFunction(()=>document.querySelector("audio").src.endsWith("English1.mp3") && document.querySelector("audio").currentTime>.12);
  await context.close();
  console.log("Hacienda: recorrido, salto, cámara y beso");
}

// Every chapter in the range is told exactly once and in order
async function chapters(from, to) {
  const { page, state, context } = await open(from);
  const told = [];
  const start = Date.now();
  for (let i = from; i < to; i++) {
    if (i === from) {
      await page.click("#next");
      if (i === 0) await page.click("#begin");
    }
    await state("film-" + i + "-");
    await page.waitForFunction(() => document.querySelector("audio").currentTime > 0.1);
    told.push(await page.evaluate(() => +document.querySelector("audio").src.match(/Line(\d+)/)[1]));
    assert(await page.isVisible("p"));
    // Sample the verse and note in the same frame, including on slow software GPUs.
    const [goal,note]=await page.evaluate(()=>["#goal","#context"].map(s=>document.querySelector(s).innerText));
    const [,chapter,verse]=goal.match(/^Job (\d+):(\d+)/);
    assert.equal(+chapter,i+1);
    assert.equal(note,direction[i].beats.findLast(([v]) => v <= +verse)?.[1] ?? direction[i].context);
    if (i === from && from === 0) {
      // Hold the shot steady. A verse change resets the orbit by design.
      await page.click("#pause");
      await page.locator("audio").evaluate(a=>{a.currentTime=.3});
      assert(await page.locator("canvas").evaluate(c => !c.dispatchEvent(new MouseEvent("contextmenu",{cancelable:true}))));
      await page.mouse.move(310,200);
      await page.mouse.down({ button:"right" });
      await page.mouse.move(360,205,{steps:3});
      await page.mouse.up({ button:"right" });
      await page.waitForFunction(()=>Number(document.body.dataset.orbit)!==0);
      assert(!(await page.isVisible("dialog")));
      await page.click("#settings");
      await page.uncheck("#subtitles");
      assert(!(await page.isVisible("p")));
      await page.check("#subtitles");
      await page.click("form button");
      assert(await page.locator("audio").evaluate((a) => a.paused));
      await page.click("#forward");
      await page.waitForFunction(() => document.querySelector("#goal").textContent.includes("1:2 "));
      await page.click("#previous");
      // the list of chapters: all of them, the current one marked, and choosing one enters it
      await page.click("#index");
      assert.equal(await page.locator("#chapterList button").count(), 42);
      assert.match(await page.innerText('#chapterList [aria-current="true"]'), /^1\. /);
      await page.click("#chapterList li:nth-child(14) button");
      await page.waitForFunction(() => document.querySelector("#goal").textContent.includes("Job 14:1 "));
      await page.click("#index");
      await page.click("#chapterList li:nth-child(1) button");
      await page.waitForFunction(() => document.querySelector("#goal").textContent.includes("Job 1:1 "));
      // the end of the recording and a key press at the same moment close the chapter only once
      await page.evaluate(() => {
        const a = document.querySelector("audio");
        a.currentTime = a.duration - 0.25;
      });
    } else await page.keyboard.press("e");
    await state((i === 41 ? "end-" : "film-") + (i + 1) + "-");
    if (i === from + 1 && i < 41) {
      await page.reload();
      await state("title-" + (i + 1) + "-");
      assert.match(await page.innerText("#next"), new RegExp("Job " + (i + 2)));
      await page.click("#next");
      await state("film-" + (i + 1) + "-");
      await page.keyboard.press("e");
      told.push(++i);
      await state((i === 41 ? "end-" : "film-") + (i + 1) + "-");
    }
  }
  assert.deepEqual(told, Array.from({ length: to - from }, (_, k) => from + k));
  if (to === 42) {
    // A finished book stays finished: reloading leads to the restored estate, not to chapter 1
    assert.equal(await page.locator("progress").evaluate((p) => p.value), 42);
    await page.reload();
    await state("title-42-");
    assert.equal(await page.innerText("#next"), "Volver a la hacienda");
    await page.click("#next");
    await state("end-42-");
    await page.keyboard.press("e");
    await state("end-42-");
    assert.equal(await page.locator("#book").count(),0);
  }
  await context.close();
  console.log(`Job ${from + 1}–${to}: contados una vez y en orden (${Math.round((Date.now() - start) / 1000)} s)`);
}

try {
  // Limit concurrent WebGL contexts on machines with software rendering.
  // "node Web/test.js planos" checks only the shots
  if (process.argv[2] !== "planos") {
    await estate();
    await chapters(0,14);
    await Promise.all([chapters(14,28), chapters(28,42)]);
  }
  const film = await browser.newPage({viewport:{width:480,height:270}});
  film.on("pageerror",e=>errors.push(e));
  await film.goto(server.url+"?render");
  await film.waitForFunction(()=>!!window.renderShot, null, {timeout: 120000});
  const shots = [
    [9,26,.75,"eagle_prey"], [9,26,3.6,"eagle_prey"],
    [11,6,1,"image_facets"],[11,12,1,"image_colt"],[11,13,1,"image_prayer"],
    [13,23,1,"image_scales"],[13,26,1,"image_sentence"],[15,16,3.5,"image_drink"],
    [18,12,1,"image_hunger"],[18,13,1,"image_sickness"],[18,14,1,"image_dragged"],
    ..."triumph - - dreamfall absence charity dust sweet taste - disgorge - honey restitution seizure - famine burden wrath - extraction -".split(" ").map((label,i)=>[20,i+5,.7,label==="-"?"zophar_venom":"image_"+label]),
    [1,7,6.6,"heaven"],[39,19,.7,"war_horse"],[4,10,1,"lion"],[4,11,.1,"lion"],[4,11,1.2,"lion"],[4,11,4,"lion"],[7,5,1,"dialogue"],
    ...[16,17,18,19].map(v=>[8,v,2,"garden"]),
    [10,8,2,"potter"],[10,9,3,"potter"],[10,10,1,"potter"],[10,11,2,"potter"],
    [26,10,2,"horizon"],[28,4,.3,"mine"],[28,4,2,"mine"],[28,4,5,"mine"],
    [28,6,1,"mine"],[28,7,1,"mine"],[28,8,1,"lion"],[28,8,4.3,"mine"],[28,11,1,"mine"],
    [29,7,.2,"city_gate"],[29,7,1.6,"city_gate"],[29,7,3,"city_gate"],[29,12,1,"city_gate"],
    [28,1,1,"mine"],[28,9,3,"mine"],[38,5,4,"earth"],[38,6,3,"earth"],[38,7,3,"earth"],
    [38,16,.4,"depths"],[38,16,4,"depths"],[38,17,1,"depths"],[38,17,4,"depths"],
    [38,18,.3,"earth"],[38,18,4,"earth"],
    ...[8,9,10,11].map(v=>[38,v,2,"tide"]),
    [42,11,10,"banquet_house"],[42,16,4,"generations"],
    [1,3,1,"estate_flocks"],[1,16,6,"fire_sheep"],[1,18,5,"eldest"],[1,19,6,"house_ruin"],
    [2,8,1,"dialogue"],[2,12,6,"dialogue"],
    [6,15,1,"dialogue"], [6,15,3,"wadi"], ...[16,17,18,19,20].map(v=>[6,v,1,"wadi"]),
    [7,6,1,"loom"],[7,9,1,"cloud"],[7,10,1,"abandoned"],[7,13,1,"dream"],[7,14,1,"dream"],
    [1,3,6,"service"], [1,9,1,"heaven"], [1,15,3,"oxen_asses"],
    [1,17,7,"camels_raid"], [1,14,4,"oxen_asses"], [1,17,2,"messenger"], [1,20,2.4,"dialogue"], [5,10,1,"snow_rain"],
    [21,8,2,"children"], [21,11,1,"children"], [38,1,1,"whirlwind_god"],
    [38,4,2,"earth"], [39,19,1,"war_horse"], [40,15,1,"behemoth"], [41,1,2,"leviathan"], [41,10,2,"whirlwind_god"], [41,32,2,"leviathan"],
    // Newly staged parables, visions, eagle stoop, persistent worms, miner torch & creation shots
    [8,14,1.5,"cobweb_house"], [8,15,1.8,"cobweb_house"],
    [9,26,2.0,"eagle_prey"],
    [10,8,4.2,"potter"],
    ..."mystery depthsOfHeaven coast judgment witness colt prayer repentance courage current sunrise shelter rest exile".split(" ").map((label,i)=>[11,i+7,1.4,"image_"+label]),
    [11,8,3.35,"image_depthsOfHeaven"], [14,2,1.5,"image_bloom"],[14,2,4.2,"image_bloom"],
    [15,20,3.7,"image_years"],[15,34,3.55,"image_bribe"],[15,34,5.1,"image_bribe"],
    [18,5,.45,"image_embers"],[18,5,3.9,"image_embers"],[18,6,3.4,"image_lamp"],
    [13,25,2.0,"moth_garment"], [13,27,2.0,"image_stocks"], [13,27,5.0,"image_stocks"], [14,10,1.0,"image_lastbreath"], [14,10,3.6,"image_lastbreath"], [14,10,6.3,"image_lastbreath"], [1,13,2.0,"eldest"], [11,19,0.4,"image_rest"], [11,19,3.2,"image_rest"], [13,28,2.5,"moth_garment"],
    [15,20,2.0,"image_years"], [15,21,2.0,"image_dread"], [15,22,2.0,"image_ambush"], [15,23,2.0,"image_bread"], [15,24,2.0,"image_king"],
    [15,33,2.0,"eliphaz_blight"], [15,34,2.0,"image_bribe"], [15,35,2.0,"image_ashes"],
    [16,12,3.0,"shaken_arrows"],
    [18,8,1.8,"image_path"], [18,9,1.8,"image_snare"], [18,10,1.8,"image_snare"], [18,15,1.5,"bildad_snare"], [18,18,1.5,"bildad_snare"],
    [20,6,1.5,"zophar_venom"], [20,14,2.0,"zophar_venom"], [20,24,1.8,"zophar_venom"], [20,26,2.0,"zophar_venom"],
    [21,24,1.8,"vessels_milk"],
    [24,6,2.0,"injustice_fields"], [24,8,2.0,"injustice_fields"], [24,10,2.0,"injustice_fields"], [24,11,2.0,"image_press"], [24,19,2.0,"snow_drought"],
    [28,3,2.5,"mine"], [28,16,2.0,"wisdom_gems"], [28,19,2.0,"wisdom_gems"], [28,25,2.0,"wind_measure"], [28,26,2.0,"wind_measure"],
    [29,3,2.0,"lamp_blessing"], [29,6,2.5,"lamp_blessing"], [29,16,2.0,"city_gate"], [29,23,2.0,"city_gate"], [29,25,2.0,"city_gate"],
    [30,14,2.0,"breach_ruin"], [30,15,2.0,"breach_ruin"],
    [37,8,1.5,"beast_dens"],
    [38,14,2.0,"clay_seal"], [38,25,1.8,"desert_channel"], [38,27,2.0,"desert_channel"], [38,28,1.8,"ice_waters"], [38,29,1.8,"ice_waters"], [38,30,2.0,"ice_waters"]
  ];
  for(const [n,v,delta,expected] of shots){
    const t=tracks[n-1].cues.find(c=>c[4]===v)[0]+delta;
    const shot=await film.evaluate(([i,t])=>{
      window.renderShot(i,t);
      return document.body.dataset.shot;
    },[n-1,t]);
    const stats=await film.evaluate(()=>window.shotStats);
    if(n===1 && v===13) assert(stats.herds.length===0,"Sin rebaños en la casa del banquete (1:13)");
    if(n===11 && v===19) assert(stats.hearth>.75,"Nadie pisa el fuego en 11:19: "+stats.hearth);
    if(n===13 && v===26) { assert.equal(stats.guests,0,"Job está solo en 13:26"); assert.equal(stats.hero,"Maimed"); }
    if(n===13 && v===27) {
      assert.equal(stats.hero,"Stocks");
      // both ankles stay inside the holes of the beam while he struggles
      stats.ankles.forEach(([x,y,z],i)=>assert(Math.abs(Math.abs(x)-.165)<.04 && Math.abs(y-.2)<.05 && z+8>.47 && z+8<.72,"Tobillo fuera del cepo "+[x,y,z]));
    }
    if(n===14 && v===10) assert.equal(stats.miner,"Lie");
    if(n===11 && v===13) assert.equal(stats.miner,"Supplication");
    if(n===11 && v===18) assert.equal(stats.miner,"Sleep");
    if(n===15 && v===34){
      assert.equal(stats.miner,"Receive");
      assert.equal(stats.giver,delta<3?"Offer":null);
      if(delta>5) assert(stats.light>10);
      if(delta<2.5) assert(stats.light<3);
    }
    if(n===18 && v===5) assert(delta<1?stats.light>6:stats.light<3);
    if(n===18 && v===6) assert.equal(stats.light,0);
    if(n===15 && v===16) assert.equal(stats.miner,"Drink");
    if(n===15 && v===20) assert.equal(stats.miner,"Ache");
    if(n===9 && v===26) assert.equal(stats.eagle,delta<1?null:delta<3?"Stoop":"Feed");
    if(expected==="estate_flocks"){
      assert.equal(stats.herds.length,4);
      assert(stats.herds.reduce((a,b)=>a+b,0)>=80);
      console.log("Rebaños",stats.herds,"llamadas totales",stats.calls);
    }
    if(n===1 && v===7) assert(stats.mouth>0,"Satanás debe articular su respuesta");
    if(n===4) {
      assert.equal(stats.lions,4);
      assert(Math.abs(stats.lionShadow - .014 * 1.05) < .0001);
      assert(Math.abs(stats.shadowUp - 1) < .0001);
      if(v===11) assert.equal(stats.lionClip,"Collapse");
      if(v===11) assert(delta<.2 ? stats.lionRoll===0 : delta<2 ? stats.lionRoll>0 && stats.lionRoll<1.5 : stats.lionRoll>1.5);
    }
    if(n===7 && v===5) { assert.equal(stats.hero,"Scrape"); assert(stats.worms > 40, "Gusanos visibles en 7:5"); }
    if(n===16 && v===12) { assert.equal(stats.hero,"Shaken"); assert(stats.worms > 40, "Los gusanos se mantienen después de 7:5"); }
    if(n===28 && v===3) assert.equal(stats.miner,"Torch");
    if(n===28 && [1,9].includes(v)) assert.equal(stats.miner,"Quarry");
    if(n===28 && v===4){
      assert.equal(stats.miner,"Idle");
      stats.minerXYZ.forEach((x,i)=>assert(Math.abs(x-stats.platform[i])<1e-5));
    }
    if(n===29){
      const [x,,z]=stats.jobXYZ;
      assert(Math.abs(x)<.83 || z > -13.84, "Job debe evitar el banco y los pilares");
    }
    if(n===38) assert.equal(stats.foundation,v===6 || v===7);
    if(n===42 && v===16){
      assert.equal(stats.body,"JobAnciano");
      assert(stats.guests>=11);
    }
    if(n===2){
      assert(!stats.pens && !stats.tents);
      assert.equal(v===8?stats.hero:stats.friends,v===8?"Scrape":"Mourn");
    }
    // three Sabeans; three bands of three Chaldeans; nobody before they are named
    if(n===1 && v>=14 && v<=17) assert.equal(stats.raiders,{oxen_asses:v===15?3:0,camels_raid:9}[expected] ?? 0,"Saqueadores en 1:"+v);
    assert.equal(shot,expected,"Job "+n+":"+v);
  }
  await film.close();
  console.log(shots.length+" planos verificados");
  assert.deepEqual(errors, []);
  console.log("OK · hacienda, 42 escenas, contexto, progreso, subtítulos e idiomas");
} finally {
  await browser.close();
  server.stop();
}
