// The packaged app on a real Windows desktop: real windows, real shortcuts and clicks, a real voice through the
// microphone, real pictures of the screen. `node test/app.mjs <part>` with part window, shared, voice, language, limits, store, rating or pictures-1 to 5; writes
// results/<part>.json and pictures, and ends with 1 when a check fails or the part takes longer than it may.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { _electron } from "playwright-core";

const root = path.resolve(import.meta.dirname, "..");
process.chdir(root);
fs.mkdirSync("results", { recursive: true });
const exe = path.join(root, "out", "YapCam Teleprompter-win32-x64", "YapCam Teleprompter.exe");
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "yapcam-"));
const part = process.argv[2];
const [what, share] = part.split("-");
const checks = [];
const finish = (late) => {
  const failed = checks.filter((one) => !one.ok);
  fs.writeFileSync(`results/${part}.json`, JSON.stringify({ part, late: Boolean(late), checks }, null, 1));
  console.log(`${part}: ${checks.length - failed.length} of ${checks.length} checks passed${late ? ", then it hung" : ""}`);
  process.exit(failed.length || late ? 1 : 0);
};
setTimeout(() => finish(true), 170_000);
process.on("unhandledRejection", (error) => {
  check("runs to its end", false, String(error?.stack ?? error).slice(0, 600));
  finish(false);
});
const check = (name, ok, seen = "") => {
  checks.push({ name, ok: Boolean(ok), seen: typeof seen === "string" ? seen : JSON.stringify(seen) });
  console.log(ok ? "PASS" : "FAIL", name, "|", checks.at(-1).seen.slice(0, 300));
};
const win = (...args) => execFileSync("powershell", ["-NoProfile", "-File", "test\\win.ps1", ...args.map(String)], { stdio: "pipe", timeout: 20_000 }).toString();
/** A question to the app that must be answered: Playwright itself waits for ever. */
const soon = (promise, what, ms = 15_000) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error(`${what}: no answer in ${ms / 1000} s`)), ms))]);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const errors = [];

async function start(profileDir, sound, more = []) {
  const app = await _electron.launch({
    executablePath: exe,
    args: [...more, `--user-data-dir=${profileDir}`, "--use-fake-device-for-media-stream", ...(sound ? [`--use-file-for-fake-audio-capture=${sound}%noloop`] : [])],
  });
  app.on("window", (page) => {
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  });
  const main = await app.firstWindow();
  await main.waitForSelector('html[data-ready="yes"]');
  return { app, main };
}
async function openPrompter(app, main) {
  const [page] = await Promise.all([app.waitForEvent("window"), main.click("#read")]);
  await page.waitForSelector('html[data-ready="yes"]');
  await wait(700);
  return page;
}
const now = (page) => page.evaluate(() => globalThis.__prompter());
const boundsOf = (app) =>
  app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .find((one) => one.getTitle() === "YapCam Prompter")
      .getBounds(),
  );
const until = async (ask, ms = 8000) => {
  const end = Date.now() + ms;
  for (;;) {
    const got = await ask();
    if (got || Date.now() > end) return got;
    await wait(100);
  }
};

const SPEECH = fs.readFileSync("test/reading.txt", "utf8");
const reading = path.join(root, "test", "reading.wav");

let app;
let main;
let page;
let box;
const file = path.join(profile, "yapcam.json");

// A plain bright window behind the prompter, which also counts the clicks that reach it.
const showBehind = () =>
  app.evaluate(async ({ BrowserWindow, screen }) => {
    const behind = new BrowserWindow({ ...screen.getPrimaryDisplay().workArea, frame: false, title: "Behind" });
    await behind.loadURL("data:text/html,<title>Behind</title><body style='background:%23fff;margin:0;height:100vh' onclick='window.n=(window.n||0)+1'>");
    behind.showInactive();
  });

async function windowPart() {
  // ---- Scripts ----
  ({ app, main } = await start(profile, reading));
  check("starts with a script to try", (await main.inputValue("#text")).startsWith("Hi, and welcome"));
  await main.screenshot({ path: "results/main.png" });
  await main.click("#new");
  await main.fill("#title", "Gettysburg");
  await main.fill("#text", SPEECH);
  await wait(900);
  check("counts the words", (await main.textContent("#count")).startsWith("271 words"), await main.textContent("#count"));
  for (const [file, holds] of [
    ["script.docx", "Welcome to our product tour"],
    ["slides.pptx", "Notes for slide one"],
    ["script.rtf", "rich text"],
    ["script.txt", "plain text"],
  ]) {
    await main.setInputFiles("#picker", path.join(root, "test", "files", file));
    await wait(700);
    const text = await main.inputValue("#text");
    check(`opens ${file}`, text.includes(holds), text.slice(0, 90));
  }
  await main.click('#list button:has-text("Gettysburg")');
  await wait(300);
  check("goes back to a script", (await main.inputValue("#text")) === SPEECH);

  await app.evaluate(({ shell }) => {
    shell.openExternal = async (url) => void (globalThis.opened = url);
  });
  await main.fill("#text", `${SPEECH}\n\n`.repeat(6));
  await main.click("#record");
  const local = await until(() => app.evaluate(() => globalThis.opened));
  const passed = await fetch(local, { redirect: "manual" });
  const whole = passed.headers.get("location") ?? "";
  check("takes a long script to the recorder", local.length < 200 && whole.startsWith("https://yapcam.cc/teleprompter?mode=record&") && Buffer.from(whole.split("#s=")[1] ?? "", "base64url").toString().startsWith("Four score"), `${local.length} characters, then ${whole.length}`);
  await main.fill("#text", SPEECH);
  await wait(700);

  // ---- The prompter ----
  page = await openPrompter(app, main);
  const how = await app.evaluate(({ BrowserWindow }) => {
    const one = BrowserWindow.getAllWindows().find((w) => w.getTitle() === "YapCam Prompter");
    return {
      top: one.isAlwaysOnTop(),
      bounds: one.getBounds(),
      others: BrowserWindow.getAllWindows()
        .filter((w) => w !== one)
        .map((w) => w.isMinimized()),
    };
  });
  check("floats on top while the main window steps aside", how.top && how.others.every(Boolean), how);
  await page.screenshot({ path: "results/prompter.png", omitBackground: true });

  win("move", 5, 700);
  await page.click("#play");
  await page.mouse.move(-10, -10);
  const from = await now(page);
  const t0 = Date.now();
  await wait(6000);
  const to = await now(page);
  const pace = ((to.at - from.at) / (Date.now() - t0)) * 60_000;
  check("plays at the speed it says", Math.abs(pace - 145) < 8, `${pace.toFixed(1)} wpm for 145`);
  win("keys", 0x26);
  await wait(200);
  check("Alt+Shift+Up makes it faster from any app", (await page.textContent("#wpm")) === "150 wpm", await page.textContent("#wpm"));
  win("keys", 0x28);
  win("keys", 0x50);
  await wait(200);
  check("Alt+Shift+P pauses from any app", (await now(page)).mode === "still", await now(page));
  win("keys", 0x52);
  await wait(200);
  check("Alt+Shift+R goes back to the start", (await now(page)).at === 0);
  win("keys", 0x27);
  await wait(200);
  check("Alt+Shift+Right goes to the next paragraph", (await now(page)).at === 30, (await now(page)).at);
  win("keys", 0x59);
  await wait(300);
  const visible = () =>
    app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()
        .find((w) => w.getTitle() === "YapCam Prompter")
        .isVisible(),
    );
  check("Alt+Shift+Y hides it", !(await visible()));
  win("keys", 0x59);
  await wait(300);
  check("and shows it again", await visible());

  // ---- Its place and size ----
  box = await boundsOf(app);
  win("move", box.x + box.width - 6, box.y + box.height - 6);
  win("pull", 120, 90);
  await wait(400);
  const larger = await boundsOf(app);
  check("its corner makes it larger", Math.abs(larger.width - box.width - 120) < 4 && Math.abs(larger.height - box.height - 90) < 4, larger);
  win("move", larger.x + 360, larger.y + 24);
  win("pull", 60, 110);
  await wait(500);
  const moved = await boundsOf(app);
  check("its bar moves it", Math.abs(moved.x - larger.x - 60) < 14 && Math.abs(moved.y - larger.y - 110) < 14 && moved.width === larger.width, moved);
  await app.close();

  // ---- After a restart ----
  const kept = JSON.parse(fs.readFileSync(file, "utf8"));
  check("keeps scripts, place and choices", kept.scripts.some((one) => one.title === "Gettysburg") && Math.abs(kept.prefs.bounds.x - moved.x) < 3, kept.prefs);
  ({ app, main } = await start(profile, reading));
  page = await openPrompter(app, main);
  const again = await boundsOf(app);
  check("opens where it was", Math.abs(again.x - moved.x) < 3 && Math.abs(again.width - moved.width) < 3, again);
  await app.close();
}

/** Starts with these scripts and choices already kept, the prompter open on the first. */
async function begin(kept) {
  fs.writeFileSync(file, JSON.stringify(kept));
  ({ app, main } = await start(profile, reading));
  page = await openPrompter(app, main);
}
const GETTYSBURG = { id: "g", title: "Gettysburg", text: SPEECH, at: 1 };

async function sharedPart() {
  await begin({ scripts: [GETTYSBURG] });
  // ---- What others see ----
  await showBehind();
  await wait(900);
  box = await boundsOf(app);
  async function seen(name) {
    await wait(500);
    win("shot", `results/${name}.png`);
    const viaCapture = await soon(
      app.evaluate(async ({ desktopCapturer, screen }) => {
        const { size } = screen.getPrimaryDisplay();
        const [source] = await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: size });
        return source.thumbnail.toPNG().toString("base64");
      }),
      "a picture of the shared screen",
      25_000,
    );
    fs.writeFileSync(`results/${name}-shared.png`, Buffer.from(viaCapture, "base64"));
    const dark = (file) =>
      app.evaluate(
        ({ nativeImage }, [file, box]) => {
          const picture = nativeImage.createFromPath(file).crop({ x: box.x + 20, y: box.y + 60, width: box.width - 40, height: box.height - 80 });
          const bytes = picture.toBitmap();
          let sum = 0;
          for (let i = 0; i < bytes.length; i += 4) sum += bytes[i];
          return Math.round(sum / (bytes.length / 4));
        },
        [path.join(root, file), box],
      );
    return { screen: await dark(`results/${name}.png`), shared: await dark(`results/${name}-shared.png`) };
  }
  const hidden = await seen("hidden");
  check("others do not see it when the screen is shared or captured", hidden.shared > 250 && hidden.screen > 250, hidden);
  await page.click("#gear");
  await page.screenshot({ path: "results/settings.png", omitBackground: true });
  await page.click("#hidden");
  await page.click("#gear");
  const shown = await seen("shown");
  check("with the switch off they do", shown.shared < 140 && shown.screen < 140, shown);

  // ---- Clicks through it ----
  const clicks = () =>
    app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()
        .find((w) => w.getTitle() === "Behind")
        .webContents.executeJavaScript("window.n||0"),
    );
  const middle = [box.x + Math.round(box.width / 2), box.y + Math.round(box.height * 0.7)];
  win("click", ...middle);
  await wait(300);
  check("a click on it stays with it", (await clicks()) === 0, await clicks());
  win("keys", 0x43);
  await wait(300);
  win("click", ...middle);
  await wait(300);
  check("Alt+Shift+C lets clicks through to what is behind", (await clicks()) === 1, { clicks: await clicks(), ...(await now(page)) });
  win("keys", 0x43);
  await wait(300);
  win("click", ...middle);
  await wait(300);
  check("and stops doing so", (await clicks()) === 1, await clicks());

  await app.close();
}

async function voicePart() {
  await begin({ scripts: [GETTYSBURG] });
  // ---- Following a voice ----
  const track = [];
  await page.click("#voice");
  const began = await until(async () => (await now(page)).speaking);
  const s0 = Date.now();
  check("hears the microphone", began, await now(page));
  while (Date.now() - s0 < 64_000) {
    const state = await now(page);
    track.push({ t: (Date.now() - s0) / 1000, at: +state.at.toFixed(1), voiceAt: state.voiceAt, speaking: state.speaking, status: state.status });
    if (track.length === 90) await page.screenshot({ path: "results/following.png", omitBackground: true });
    if (state.mode !== "voice") break;
    await wait(200);
  }
  fs.writeFileSync("results/track.json", JSON.stringify(track));
  const near = (t) => track.reduce((best, one) => (Math.abs(one.t - t) < Math.abs(best.t - t) ? one : best));
  const before = track.filter((one) => one.t > 4 && one.t < 37);
  const backwards = track.filter((one, i) => i && one.at < track[i - 1].at - 0.5).length;
  const steps = before.map((one, i) => (i ? one.at - before[i - 1].at : 0));
  check(
    "says that it listens on this computer",
    track.some((one) => one.status === "Listening, on this computer only"),
    near(5),
  );
  check("follows the reading", near(20).voiceAt >= 36 && near(20).voiceAt <= 50 && near(36).voiceAt >= 78 && near(36).voiceAt <= 92, { at20: near(20), at36: near(36) });
  check("glides without jumps", Math.max(...steps) < 2.6 && backwards === 0, { largestStep: Math.max(...steps), backwards });
  const quiet = track.filter((one) => one.t > 38.4 && one.t < 41);
  check("waits when the reader pauses", quiet.length > 3 && quiet.at(-1).at - quiet[0].at < 0.7, { from: quiet[0], to: quiet.at(-1) });
  check("finds the reader again after a skipped sentence", near(48).voiceAt >= 106 && near(48).voiceAt <= 123 && near(62).voiceAt >= 136, { at48: near(48), at62: near(62) });
  check("counts one free voice read", (await now(page)).access.left === 2, (await now(page)).access);
  await page.click("#voice");
  await wait(300);
  check("stops listening", (await now(page)).mode === "still");
  await app.close();
}

/** Dutch, one of the languages that share the large model: read out while it arrives, and followed once it is here. */
async function languagePart() {
  const { text, ends } = JSON.parse(fs.readFileSync("test/dutch.json", "utf8"));
  const dutch = path.join(root, "test", "dutch.wav");
  fs.writeFileSync(file, JSON.stringify({ scripts: [{ id: "nl", title: "Nederlands", text, at: 1 }] }));
  ({ app, main } = await start(profile, dutch));
  page = await openPrompter(app, main);
  await page.click("#voice");
  const first = await until(async () => {
    const state = await now(page);
    return state.paced && state.at > 3 && state;
  }, 15_000);
  check("moves at the reader's speed while the language arrives", first && first.status.includes("of 682 MB"), first || (await now(page)));
  await page.screenshot({ path: "results/arriving.png", omitBackground: true });
  const came = await until(async () => {
    const state = await now(page);
    return state.paced === false && state.status.startsWith("Listening") && state;
  }, 75_000);
  check("then listens, without a click", came, came || (await now(page)));
  await app.close();

  ({ app, main } = await start(profile, dutch));
  page = await openPrompter(app, main);
  await page.click("#voice");
  await until(async () => (await now(page)).speaking);
  const s0 = Date.now();
  const track = [];
  while (Date.now() - s0 < 40_000) {
    const state = await now(page);
    track.push({ t: (Date.now() - s0) / 1000, at: +state.at.toFixed(1), voiceAt: state.voiceAt, status: state.status, paced: state.paced });
    if (state.mode !== "voice") break;
    await wait(200);
  }
  fs.writeFileSync("results/dutch-track.json", JSON.stringify(track));
  const seen = ends.slice(0, -1).map(({ t, words }) => ({ words, at: track.reduce((best, one) => (Math.abs(one.t - t - 1.4) < Math.abs(best.t - t - 1.4) ? one : best)).voiceAt }));
  check("follows a Dutch reader sentence by sentence", seen.every(({ words, at }) => at > words - 7 && at < words + 7), seen);
  check("and reaches the end with them", track.at(-1).at >= ends.at(-1).words - 3 && track.every((one) => one.paced === false), track.at(-1));
  await app.close();
}

async function limitsPart() {
  // ---- The free voice reads of a week ----
  // The reads count from Monday on, so ones from minutes ago fall in this week whenever this runs, but for its first hour.
  await begin({ scripts: [GETTYSBURG], reads: [31, 32, 33].map((minutes) => Date.now() - minutes * 60_000) });
  await page.click("#voice");
  const offered = await until(() => page.isVisible("#offer"), 15_000);
  check("offers Web Pro when the free reads are used", offered, (await now(page)).access);
  await page.screenshot({ path: "results/offer.png", omitBackground: true });
  await page.click("#steady");
  await wait(1200);
  check("and still plays at a steady speed", (await now(page)).mode === "play" && (await now(page)).at > 1);
  await app.close();

  // ---- A language it has no speech model for, and one it fetches ----
  const scripts = [
    { id: "id", title: "Bahasa Indonesia", text: "Selamat pagi semuanya dan selamat datang di presentasi ini. Hari ini kami akan menunjukkan cara melihat ke kamera dengan tenang sambil membaca. ".repeat(4), at: 1 },
    { id: "de", title: "Deutsch", text: "Guten Morgen zusammen und herzlich willkommen zu dieser Vorstellung. Heute zeigen wir, wie man ruhig in die Kamera schaut, während man vorliest. ".repeat(4), at: 1 },
  ];
  await begin({ scripts });
  await page.click("#voice");
  await wait(6000);
  const paced = await now(page);
  check("a language without a model moves at your speed while you speak", paced.paced === true && paced.at > 6 && paced.at < 16, paced);
  await page.click("#voice");
  await page.click("#edit");
  await main.click('#list button:has-text("Deutsch")');
  await main.click("#read");
  await wait(900);
  await page.click("#voice");
  const german = await until(async () => {
    const state = await now(page);
    return state.mode === "voice" && state.status.startsWith("Listening") && state;
  }, 90_000);
  check("fetches German once and listens in it", german && german.paced === false, german || (await now(page)));
  await app.close();
}

/** Buying in the Microsoft Store: the module as it is in a copy without a Store, then the whole way with a Store of our own. */
async function storePart() {
  await begin({ scripts: [GETTYSBURG], reads: [31, 32, 33].map((minutes) => Date.now() - minutes * 60_000) });
  const alone = await soon(
    app.evaluate(async ({ BrowserWindow }) => {
      const own = process.mainModule.require(`${process.resourcesPath}\\yapcam_store.node`);
      const handle = BrowserWindow.getAllWindows()[0].getNativeWindowHandle();
      const said = {};
      for (const [name, ...more] of [["products"], ["owned"], ["buy", "9PP6R64C0QFC"]]) said[name] = await own[name](handle, ...more).then(JSON.stringify, (error) => error.message);
      try {
        own.products();
      } catch (error) {
        said.without = error.message;
      }
      return said;
    }),
    "the Store module",
    40_000,
  );
  // What Windows says to a copy the Store does not know: no products (its code for that), nothing owned, nothing bought.
  const code = /^0x[0-9A-F]{8}$/;
  check("Windows' own Store answers every question, and sells nothing to a copy it does not know", code.test(alone.products) && (alone.owned === "[]" || code.test(alone.owned)) && (alone.buy === '"closed"' || code.test(alone.buy)) && alone.without?.includes("native handle"), alone);

  await page.click("#voice");
  await until(() => page.isVisible("#offer"), 15_000);
  check("and the app sends them to yapcam.cc, as before", (await page.textContent("#buy")) === "See Web Pro" && !(await now(page)).access.price, await page.textContent("#buy"));
  await page.click("#later");

  await app.evaluate(({ BrowserWindow }) => {
    globalThis.shop = { owned: false, outcome: "closed", asked: [], windows: null };
    process.mainModule.require("./store.js").use({
      owned: async () => (shop.owned ? ["voice"] : []),
      products: async () => [
        { id: "9OTHER000000", token: "other", title: "Other", price: "$1.99", owned: false },
        { id: "9VOICE000000", token: "voice", title: "Follow voice", price: "$9.99", owned: false },
      ],
      buy: async (_window, id) => {
        shop.asked.push(id);
        await new Promise((resolve) => setTimeout(resolve, 600));
        shop.windows = Object.fromEntries(BrowserWindow.getAllWindows().map((one) => [one.getTitle(), { shown: one.isVisible() && !one.isMinimized(), top: one.isAlwaysOnTop() }]));
        if (shop.outcome === "refused") throw new Error("0x80070005");
        return shop.outcome;
      },
    });
  });
  const offered = async () => {
    await page.click("#voice");
    return until(async () => (await page.isVisible("#offer")) && (await page.textContent("#buy")), 15_000);
  };
  const button = await offered();
  check("offers it at the Store's own price", button === "Pay $9.99 once" && (await page.textContent("#offerBody")).startsWith("One payment, no subscription"), button);
  await page.screenshot({ path: "results/store-offer.png", omitBackground: true });
  check("and beside the scripts", (await main.textContent("#buy")) === "Pay $9.99 once" && (await main.textContent("#planText")).startsWith("Free voice reads left this week: 0."), await main.textContent("#planText"));

  const settled = () => until(() => page.isEnabled("#buy"), 10_000);
  await page.click("#buy");
  await wait(200);
  await settled();
  const during = await app.evaluate(() => shop.windows);
  check("the Store's window opens over the main one, with nothing above it", during["YapCam Teleprompter"]?.shown && during["YapCam Prompter"]?.top === false, during);
  await wait(500);
  const after = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((one) => [one.getTitle(), one.isAlwaysOnTop()]));
  check("closing it changes nothing, and the prompter floats again", (await page.isVisible("#offer")) && (await page.textContent("#buy")) === "Pay $9.99 once" && after.some(([title, top]) => title === "YapCam Prompter" && top), after);

  await app.evaluate(() => void (shop.outcome = "refused"));
  await page.click("#buy");
  await wait(200);
  await settled();
  check("a Store that refuses leads to yapcam.cc", (await page.textContent("#buy")) === "See Web Pro" && (await page.textContent("#offerBody")).includes("did not answer"), await page.textContent("#offerBody"));
  await page.click("#later");

  await app.evaluate(() => void (shop.outcome = "bought"));
  await offered();
  await page.click("#buy");
  const paid = await until(async () => (await now(page)).access.pro && (await now(page)), 10_000);
  check("paying opens it at once", paid && !(await page.isVisible("#offer")) && paid.status === "Paid: Follow voice as often as you like", paid);
  await page.screenshot({ path: "results/store-paid.png", omitBackground: true });
  check("each time for this add-on", (await app.evaluate(() => shop.asked.join())) === "9VOICE000000,9VOICE000000,9VOICE000000");
  await page.click("#voice");
  check("and the voice is followed", await until(async () => (await now(page)).mode === "voice", 20_000), await now(page));
  await wait(500);
  await app.close();

  ({ app, main } = await start(profile, reading));
  await wait(1200);
  const keptStore = JSON.parse(fs.readFileSync(file, "utf8")).store;
  check("it stays paid without a Store to ask", keptStore.owned === true && !(await main.isVisible("#plan")), keptStore);
  await app.close();
}

/** Asks for a rating once two scripts were read out, in the main window and only there. */
async function ratingPart() {
  const short = "One two three four five six seven eight nine ten. ".repeat(6).trim();
  await begin({ scripts: [{ id: "s", title: "Short", text: short, at: 1 }], prefs: { wpm: 400 } });
  await app.evaluate(({ shell }) => {
    shell.openExternal = async (url) => void (globalThis.opened = url);
  });
  const readIt = async () => {
    await page.click("#play");
    await wait(1500);
    await until(async () => (await now(page)).mode === "still", 20_000);
    await wait(400);
  };
  await readIt();
  check("does not ask for a rating after the first script", (await now(page)).at === 60 && !(await main.isVisible("#rating")), await now(page));
  await readIt();
  check("asks once a second one was read out", await until(() => main.isVisible("#rating")));
  await page.click("#close");
  await wait(900);
  await main.screenshot({ path: "results/rating.png" });
  await main.click("#notNow");
  await wait(700);
  const said = JSON.parse(fs.readFileSync(file, "utf8")).rating;
  check("Not now puts it away", !(await main.isVisible("#rating")) && said.read === 2 && said.asked === 1 && !said.done, said);
  await main.click("#about");
  await main.click("#rateApp");
  const opened = await until(() => app.evaluate(() => globalThis.opened));
  check("Rate opens the Store's own page for it", opened === "ms-windows-store://review/?ProductId=9PP6R64C0QFC", opened);
  await app.close();

  // Two months after a Not now it asks once more; after a rating, or a second Not now, never again.
  for (const [rating, asks] of [[{ read: 5, asked: 1, at: Date.now() - 61 * 24 * 3600_000, done: false }, true], [{ read: 9, asked: 1, at: Date.now() - 61 * 24 * 3600_000, done: true }, false]]) {
    fs.writeFileSync(file, JSON.stringify({ scripts: [GETTYSBURG], rating }));
    ({ app, main } = await start(profile));
    await wait(500);
    check(asks ? "asks again two months later" : "never after a rating", (await main.isVisible("#rating")) === asks, rating);
    await app.close();
  }
}

/** The app in each of its languages, at twice the usual sharpness: what the Microsoft Store's pictures are made from. */
async function picturesPart() {
  const { WORDS } = createRequire(import.meta.url)("../src/words.js");
  const scripts = JSON.parse(fs.readFileSync("test/picture-scripts.json", "utf8"));
  const models = path.join(profile, "models");
  fs.mkdirSync(models);
  for (const lang of Object.keys(WORDS).filter((_, i) => i % 5 === Number(share) - 1)) {
    const own = fs.mkdtempSync(path.join(os.tmpdir(), "yapcam-"));
    fs.symlinkSync(models, path.join(own, "models"), "junction");
    fs.writeFileSync(path.join(own, "yapcam.json"), JSON.stringify({ scripts: scripts[lang].map((one, i) => ({ id: String(i), at: 1, ...one })), prefs: { bounds: { x: 500, y: 40, width: 820, height: 330 }, fontSize: 32 } }));
    ({ app, main } = await start(own, reading, [`--tongue=${lang}`, "--force-device-scale-factor=2"]));
    check(`speaks ${lang}`, (await main.textContent("#read")).trim() === WORDS[lang].openPrompter, await main.textContent("#read"));
    const count = await main.textContent("#count");
    check(`counts words in ${lang}`, Number(/\d+/.exec(count)?.[0]) > 40, count);
    await main.screenshot({ path: `results/${lang}-main.png` });
    await app.evaluate(({ shell }) => {
      shell.openExternal = async (url) => void (globalThis.opened = url);
    });
    await main.click("#pro");
    const to = (await until(() => app.evaluate(() => globalThis.opened))) || "";
    check(`Web Pro opens in ${lang}`, to.startsWith(`https://yapcam.cc/pro/windows${lang === "en" ? "" : `/${lang}`}#`), to.split("#")[0]);
    // The large model is fetched once and shared by all languages here.
    const model = await main.evaluate((code) => window.yapcam.voiceModel(code), lang.slice(0, 2));
    check(`has its speech model for ${lang}`, model.ok, model);
    page = await openPrompter(app, main);
    await page.screenshot({ path: `results/${lang}-prompter.png`, omitBackground: true });
    await page.click("#gear");
    await page.screenshot({ path: `results/${lang}-settings.png`, omitBackground: true });
    await page.click("#gear");
    await page.evaluate(() => document.querySelector('[data-at="14"]').click());
    await page.click("#voice");
    await until(async () => (await now(page)).status === WORDS[lang].here, 60_000);
    await page.mouse.move(400, 200);
    await wait(700);
    check(`listens in ${lang}`, (await now(page)).status === WORDS[lang].here, (await now(page)).status);
    await page.screenshot({ path: `results/${lang}-listening.png`, omitBackground: true });
    await app.close();
  }
}

await { window: windowPart, shared: sharedPart, voice: voicePart, language: languagePart, limits: limitsPart, store: storePart, rating: ratingPart, pictures: picturesPart }[what]();
check("no errors in the windows", errors.length === 0, errors);
finish(false);
