const { app, BrowserWindow, MessageChannelMain, Menu, globalShortcut, ipcMain, nativeTheme, net, powerSaveBlocker, screen, session, shell, utilityProcess } = require("electron");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const MODELS = require("./models.json");
const store = require("./store.js");
const { keyOf, pick } = require("./words.js");

const SITE = "https://yapcam.cc";
const FREE_VOICE_READS = 3; // a calendar week, as in the teleprompter dock for OBS (yapcam.cc/pricing)
const SAME_READ_MS = 30 * 60_000;
const KEEP_PRO_OFFLINE_MS = 30 * 24 * 60 * 60_000;

/** The words of the app, in the language Windows itself is in. */
const tongue = () => app.commandLine.getSwitchValue("tongue") || (app.getPreferredSystemLanguages()[0] ?? "en");
let words = pick("en");

// ---- What is kept, in one file on this computer ----

const DEFAULT_PREFS = { wpm: 145, fontSize: 30, opacity: 0.82, mirror: false, hidden: true, language: "auto", bounds: null };
let kept = null;
let keptFile = null;

function load() {
  keptFile = path.join(app.getPath("userData"), "yapcam.json");
  let data = {};
  try {
    data = JSON.parse(fs.readFileSync(keptFile, "utf8"));
  } catch (error) {
    // A file that is there and does not read is set aside, never written over: it holds someone's scripts.
    if (error.code !== "ENOENT") {
      try {
        fs.renameSync(keptFile, `${keptFile}.${Date.now()}.unread`);
      } catch {}
    }
  }
  kept = {
    scripts: Array.isArray(data.scripts) ? data.scripts : [],
    prefs: { ...DEFAULT_PREFS, ...data.prefs },
    reads: Array.isArray(data.reads) ? data.reads : [],
    pass: typeof data.pass === "string" ? data.pass : crypto.randomBytes(32).toString("base64url"),
    pro: data.pro ?? { on: false, at: 0 },
    store: { owned: false, at: 0, said: "", ...data.store },
    rating: { read: 0, asked: 0, at: 0, done: false, ...data.rating },
    current: data.current ?? null,
  };
  if (!kept.scripts.length) kept.scripts.push({ id: crypto.randomUUID(), title: words.welcome, text: words.welcomeText, at: Date.now() });
  save();
}

let saving = null;
function saveNow() {
  clearTimeout(saving);
  saving = null;
  const next = `${keptFile}.new`;
  fs.writeFileSync(next, JSON.stringify(kept, null, 1));
  fs.renameSync(next, keptFile);
}
function save() {
  if (!saving) saving = setTimeout(saveNow, 300);
}

// ---- Windows ----

let main = null;
let prompter = null;
let clickThrough = false;
let leaving = false;

const page = (name) => path.join(__dirname, name);
const webPreferences = () => ({ preload: page("preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false, additionalArguments: [`--tongue=${tongue()}`] });

function guard(window) {
  const own = window.webContents;
  own.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: "deny" };
  });
  own.on("will-navigate", (event) => event.preventDefault());
  own.on("context-menu", (_event, { isEditable, selectionText, editFlags }) => {
    if (!isEditable && !selectionText) return;
    Menu.buildFromTemplate([
      ...(isEditable ? [{ role: "cut", label: words.cut, enabled: editFlags.canCut }] : []),
      { role: "copy", label: words.copy, enabled: editFlags.canCopy },
      ...(isEditable ? [{ role: "paste", label: words.pasteHere, enabled: editFlags.canPaste }, { role: "selectAll", label: words.all }] : []),
    ]).popup({ window });
  });
}

/** Only our own pages, and the App Store, open from the app. */
function openOutside(url) {
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol === "https:" && ["yapcam.cc", "github.com"].includes(hostname)) void (url.length > 2000 ? openLong(url) : shell.openExternal(url));
  } catch {}
}

/** Windows opens no address longer than about 2,000 characters, and a script behind the # makes it longer: the browser is
 *  sent to this computer itself, once, which passes it on to the whole address. */
function openLong(url) {
  const key = crypto.randomBytes(16).toString("hex");
  const server = http.createServer((request, response) => {
    if (request.url !== `/${key}`) return void response.writeHead(404).end();
    response.writeHead(302, { Location: url, "Cache-Control": "no-store", Connection: "close" }).end();
    server.close();
  });
  server.maxHeadersCount = 100;
  server.listen(0, "127.0.0.1", () => void shell.openExternal(`http://127.0.0.1:${server.address().port}/${key}`));
  setTimeout(() => server.close(), 60_000).unref();
}

function showMain() {
  if (main) {
    if (main.isMinimized()) main.restore();
    main.show();
    main.focus();
    return;
  }
  main = new BrowserWindow({
    width: 1080,
    height: 720,
    minWidth: 640,
    minHeight: 480,
    title: "YapCam Teleprompter",
    icon: page("icon.png"),
    backgroundColor: "#0f1219",
    show: false,
    webPreferences: webPreferences(),
  });
  guard(main);
  main.once("ready-to-show", () => main.show());
  main.on("closed", () => {
    main = null;
  });
  void main.loadFile(page("library.html"));
}

function placeFor(display) {
  const area = display.workArea;
  const width = Math.min(760, area.width - 40);
  return { x: Math.round(area.x + (area.width - width) / 2), y: area.y + 8, width, height: Math.min(320, area.height - 40) };
}

/** Where the prompter was last, unless that screen is gone. */
function prompterBounds() {
  const was = kept.prefs.bounds;
  if (was) {
    const area = screen.getDisplayMatching(was).workArea;
    const seen = Math.min(was.x + was.width, area.x + area.width) - Math.max(was.x, area.x);
    const top = was.y >= area.y - 10 && was.y < area.y + area.height - 60;
    if (seen > 160 && top) return was;
  }
  return placeFor(main ? screen.getDisplayMatching(main.getBounds()) : screen.getPrimaryDisplay());
}

function keepBounds() {
  if (!prompter) return;
  kept.prefs.bounds = prompter.getBounds();
  save();
}

const SHORTCUTS = {
  "Alt+Shift+P": "play",
  "Alt+Shift+V": "voice",
  "Alt+Shift+Up": "faster",
  "Alt+Shift+Down": "slower",
  "Alt+Shift+Left": "back",
  "Alt+Shift+Right": "ahead",
  "Alt+Shift+R": "top",
};

function openPrompter() {
  if (prompter) {
    prompter.webContents.send("script", currentScript());
    prompter.show();
    prompter.focus();
    return;
  }
  prompter = new BrowserWindow({
    ...prompterBounds(),
    minWidth: 380,
    minHeight: 170,
    title: "YapCam Prompter",
    icon: page("icon.png"),
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    hasShadow: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    show: false,
    webPreferences: webPreferences(),
  });
  guard(prompter);
  prompter.on("moved", keepBounds);
  prompter.setAlwaysOnTop(true, "screen-saver");
  prompter.setContentProtection(kept.prefs.hidden);
  prompter.once("ready-to-show", () => {
    prompter.show();
    prompter.focus();
  });
  prompter.on("closed", () => {
    prompter = null;
    stayAwake(false);
    clickThrough = false;
    stopSpeech();
    for (const keys of [...Object.keys(SHORTCUTS), "Alt+Shift+Y", "Alt+Shift+C"]) globalShortcut.unregister(keys);
    if (!leaving) showMain();
  });
  // Another program may hold one of these already: the buttons do the same, so a refusal needs no message.
  for (const [keys, command] of Object.entries(SHORTCUTS)) globalShortcut.register(keys, () => prompter?.webContents.send("command", command));
  globalShortcut.register("Alt+Shift+Y", () => {
    if (!prompter) return;
    if (prompter.isVisible()) prompter.hide();
    else prompter.showInactive();
  });
  globalShortcut.register("Alt+Shift+C", () => setClickThrough(!clickThrough));
  void prompter.loadFile(page("prompter.html"));
}

function setClickThrough(on) {
  if (!prompter) return;
  clickThrough = on;
  prompter.setIgnoreMouseEvents(on, { forward: true });
  prompter.webContents.send("command", on ? "through" : "solid");
}

const currentScript = () => kept.scripts.find((script) => script.id === kept.current) ?? kept.scripts[0];

/** Someone who reads for ten minutes touches nothing, and Windows would turn the screen off. */
let awake = null;
function stayAwake(on) {
  if (on === (awake !== null)) return;
  if (on) awake = powerSaveBlocker.start("prevent-display-sleep");
  else {
    powerSaveBlocker.stop(awake);
    awake = null;
  }
}

// ---- Speech ----

let speech = null;
let resting = null;
function stopSpeech() {
  speech?.kill();
  speech = null;
}

const bundled = (lang) => path.join(app.isPackaged ? process.resourcesPath : path.join(__dirname, ".."), "models", lang);
const downloaded = (lang) => path.join(app.getPath("userData"), "models", lang);

/** Where the model a language is heard with is, or null while it is not here. Many languages share one large model. */
function modelDir(lang) {
  const model = MODELS.languages[lang];
  if (!model) return null;
  return [bundled(model), downloaded(model)].find((dir) => MODELS.models[model].files.every((file) => fs.existsSync(path.join(dir, file.name)))) ?? null;
}

const fetching = new Map();
async function fetchModel(model) {
  const { base, files } = MODELS.models[model];
  const dir = downloaded(model);
  fs.mkdirSync(dir, { recursive: true });
  const total = files.reduce((sum, file) => sum + file.size, 0);
  let done = 0;
  let told = -1;
  const tell = (bytes) => {
    done += bytes;
    const percent = Math.min(100, Math.floor((done / total) * 100));
    if (percent !== told) prompter?.webContents.send("voice:progress", model, (told = percent));
  };
  for (const file of files) {
    const target = path.join(dir, file.name);
    if (fs.existsSync(target)) {
      tell(file.size);
      continue;
    }
    // A download that was cut off, by closing the app for example, goes on where it stopped.
    const part = `${target}.part`;
    const had = fs.existsSync(part) ? fs.statSync(part).size : 0;
    const response = await net.fetch(`${base}/${model}-${file.name}`, had ? { headers: { Range: `bytes=${had}-` } } : {});
    const more = response.status === 206;
    if (!response.ok || !response.body) {
      fs.rmSync(part, { force: true });
      throw new Error(`${response.status} for ${model}-${file.name}`);
    }
    const hash = crypto.createHash("sha256");
    if (more) {
      for await (const chunk of fs.createReadStream(part)) hash.update(chunk);
      tell(had);
    }
    const out = fs.createWriteStream(part, { flags: more ? "a" : "w" });
    for await (const chunk of response.body) {
      hash.update(chunk);
      if (!out.write(chunk)) await new Promise((resolve) => out.once("drain", resolve));
      tell(chunk.length);
    }
    await new Promise((resolve, reject) => out.end((error) => (error ? reject(error) : resolve())));
    if (hash.digest("hex") !== file.sha256) {
      fs.rmSync(part, { force: true });
      throw new Error(`${model}-${file.name} did not arrive whole`);
    }
    fs.renameSync(part, target);
  }
}

// ---- Free voice reads, and paying for more: in the Microsoft Store (Follow voice in this app) or on yapcam.cc ----

function weekStart(now = new Date()) {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day.getTime();
}
const readsLeft = () => Math.max(0, FREE_VOICE_READS - kept.reads.filter((at) => at >= weekStart()).length);
/** One free read is half an hour of takes: stopping and starting again within it costs nothing. */
const sameRead = () => kept.reads.some((at) => Date.now() - at < SAME_READ_MS);
const isPro = () => kept.store.owned || (kept.pro.on && Date.now() - kept.pro.at < KEEP_PRO_OFFLINE_MS);
let offer = null; // { id, price }: what the Microsoft Store sells it for, while it does
const access = () => ({ pro: isPro(), inStore: kept.store.owned, left: sameRead() ? Math.max(1, readsLeft()) : readsLeft(), free: FREE_VOICE_READS, price: offer?.price ?? null });
const tellAccess = () => {
  for (const window of [main, prompter]) window?.webContents.send("pro", access());
};

async function checkPro() {
  try {
    const response = await net.fetch(`${SITE}/api/web-pro/status`, { headers: { "x-yapcam-dock": kept.pass }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    const answer = await response.json();
    if (!response.ok || answer.error) throw new Error("no answer");
    const was = isPro();
    kept.pro = { on: answer.pro === true, at: Date.now() };
    save();
    if (was !== isPro()) tellAccess();
  } catch {
    // Offline, or the site did not answer: what was known before holds for a while.
  }
  return access();
}

/** What was bought in the Store holds on every PC of the same Microsoft account, and ends when the money is given back. */
async function checkStore() {
  const window = main ?? prompter;
  if (!window) return;
  const before = JSON.stringify(access());
  try {
    const { owned, offer: now } = await store.look(window);
    offer = now;
    kept.store = { owned, at: Date.now(), said: owned ? "owned" : now ? "for sale" : "not for sale" };
  } catch (error) {
    // No Store, or no answer: what was known before holds, and the way to pay is yapcam.cc.
    offer = null;
    kept.store.said = error.message;
  }
  save();
  if (JSON.stringify(access()) !== before) tellAccess();
}

let buying = null;
/** The Store's window opens over the main one, never over the prompter: that floats above everything, a payment too. */
async function buyInStore() {
  showMain();
  if (!main.isVisible()) await new Promise((resolve) => main.once("show", resolve));
  prompter?.setAlwaysOnTop(false);
  let outcome;
  try {
    outcome = await store.buy(main, offer.id);
  } catch (error) {
    kept.store.said = error.message;
    outcome = "server";
  }
  if (prompter) {
    prompter.setAlwaysOnTop(true, "screen-saver");
    prompter.focus();
    main?.minimize();
  }
  if (outcome === "bought" || outcome === "owned") {
    offer = null;
    kept.store = { owned: true, at: Date.now(), said: outcome };
  } else if (outcome !== "closed") offer = null; // The Store cannot take it now, so the way to pay is yapcam.cc.
  save();
  tellAccess();
  return outcome;
}

/** After "See Web Pro" the purchase happens in the browser, so the app asks now and then until it is there. */
let waiting = null;
function openPro() {
  // The page is in the app's own language (yapcam.cc/pro/windows/<language>, English without one).
  const shown = keyOf(tongue());
  void shell.openExternal(`${SITE}/pro/windows${shown === "en" ? "" : `/${shown}`}#${kept.pass}`);
  clearInterval(waiting);
  const until = Date.now() + 30 * 60_000;
  waiting = setInterval(async () => {
    const { pro } = await checkPro();
    if (pro || Date.now() > until) clearInterval(waiting);
  }, 10_000);
}

// ---- A rating in the Microsoft Store ----

const RATE_PAGE = "ms-windows-store://review/?ProductId=9PP6R64C0QFC";
const ASK_AGAIN_MS = 60 * 24 * 3600_000;
/** Asked for in the main window, never over a reading: after the second script read out, and once more two months later. */
function mayAskRating() {
  const { read, asked, at, done } = kept.rating;
  return !done && read >= 2 && (asked === 0 || (asked === 1 && Date.now() - at > ASK_AGAIN_MS));
}

// ---- What the windows ask for ----

function handle() {
  const every = (channel, ...args) => {
    for (const window of [main, prompter]) window?.webContents.send(channel, ...args);
  };
  ipcMain.handle("state", () => ({ scripts: kept.scripts, current: currentScript().id, prefs: kept.prefs, access: access(), languages: languages(), version: app.getVersion(), rating: mayAskRating() }));
  ipcMain.handle("script:save", (_event, { id, title, text }) => {
    let script = kept.scripts.find((one) => one.id === id);
    if (!script) {
      script = { id: crypto.randomUUID() };
      kept.scripts.unshift(script);
    }
    Object.assign(script, { title: String(title ?? "").slice(0, 200), text: String(text ?? "").slice(0, 400_000), at: Date.now() });
    kept.current = script.id;
    save();
    prompter?.webContents.send("script", script);
    return script;
  });
  ipcMain.handle("script:delete", (_event, id) => {
    kept.scripts = kept.scripts.filter((script) => script.id !== id);
    if (!kept.scripts.length) kept.scripts.push({ id: crypto.randomUUID(), title: "", text: "", at: Date.now() });
    if (kept.current === id) kept.current = kept.scripts[0].id;
    save();
    return kept.scripts;
  });
  ipcMain.handle("prefs", (_event, change) => {
    for (const key of ["wpm", "fontSize", "opacity", "mirror", "hidden", "language"]) if (typeof change?.[key] === typeof DEFAULT_PREFS[key]) kept.prefs[key] = change[key];
    prompter?.setContentProtection(kept.prefs.hidden);
    save();
    every("prefs", kept.prefs);
    return kept.prefs;
  });
  ipcMain.handle("prompter:open", (_event, id) => {
    if (kept.scripts.some((script) => script.id === id)) kept.current = id;
    save();
    openPrompter();
    main?.minimize();
  });
  ipcMain.handle("prompter:current", () => ({ script: currentScript(), prefs: kept.prefs, access: access(), languages: languages() }));
  ipcMain.on("prompter:close", () => prompter?.close());
  ipcMain.on("main:show", showMain);
  ipcMain.on("prompter:reading", (_event, on) => stayAwake(on === true));
  // A transparent window has no edges of its own to pull, so its grips send where the pointer goes.
  let pulled = null;
  ipcMain.on("prompter:resize", (_event, phase, way) => {
    if (!prompter) return;
    const now = screen.getCursorScreenPoint();
    if (phase === "start") pulled = { was: prompter.getBounds(), from: now };
    else if (pulled) {
      const { was, from } = pulled;
      prompter.setBounds({
        ...was,
        width: way.includes("x") ? Math.max(380, was.width + now.x - from.x) : was.width,
        height: way.includes("y") ? Math.max(170, was.height + now.y - from.y) : was.height,
      });
      if (phase === "end") {
        pulled = null;
        keepBounds();
      }
    }
  });
  ipcMain.on("open", (_event, url) => openOutside(url));

  ipcMain.handle("voice:begin", async () => {
    if (!isPro() && access().left === 0) await Promise.all([checkPro(), checkStore()]);
    return access();
  });
  ipcMain.handle("voice:used", () => {
    if (!isPro() && !sameRead()) {
      kept.reads = [...kept.reads.filter((at) => at >= weekStart()), Date.now()];
      save();
      every("pro", access());
    }
    return access();
  });
  ipcMain.handle("voice:model", async (_event, lang) => {
    const model = MODELS.languages[lang];
    if (!model) return { ok: false };
    if (!modelDir(lang)) {
      if (!fetching.has(model)) fetching.set(model, fetchModel(model).finally(() => fetching.delete(model)));
      try {
        await fetching.get(model);
      } catch (error) {
        console.error("speech model:", error.message);
        return { ok: false, failed: true };
      }
    }
    return { ok: true };
  });
  ipcMain.on("voice:start", (event, lang) => {
    const dir = modelDir(lang);
    if (!dir) return;
    clearTimeout(resting);
    if (!speech) {
      speech = utilityProcess.fork(page("speech.js"), [], { serviceName: "YapCam speech" });
      const own = speech;
      own.on("exit", () => {
        if (speech === own) speech = null;
      });
    }
    const { port1, port2 } = new MessageChannelMain();
    speech.postMessage({ type: "start", dir, language: MODELS.languages[lang] === "many" ? lang : null }, [port1]);
    event.sender.postMessage("voice:port", null, [port2]);
  });
  // The speech process goes a while after the last word: a new take starts at once, and an idle app holds no model.
  ipcMain.on("voice:stop", () => {
    clearTimeout(resting);
    resting = setTimeout(stopSpeech, 5 * 60_000);
  });
  ipcMain.on("read:out", () => {
    kept.rating.read += 1;
    save();
    main?.webContents.send("rating", mayAskRating());
  });
  ipcMain.on("rating:answer", (_event, yes) => {
    Object.assign(kept.rating, { asked: kept.rating.asked + 1, at: Date.now(), done: kept.rating.done || yes === true });
    save();
    if (yes === true) shell.openExternal(RATE_PAGE).catch((error) => console.error("store:", error.message));
  });
  ipcMain.handle("pro:check", checkPro);
  ipcMain.on("pro:open", openPro);
  // A second press while the Store's window is open belongs to the same purchase.
  ipcMain.handle("store:buy", () => (offer ? (buying ??= buyInStore().finally(() => (buying = null))) : "server"));
}

const languages = () => Object.entries(MODELS.languages).map(([code, model]) => ({ code, model, ready: modelDir(code) !== null, size: MODELS.models[model].files.reduce((sum, file) => sum + file.size, 0) }));

// ---- Start ----

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => (prompter ? prompter.show() : showMain()));
  app.setAppUserModelId("cc.yapcam.teleprompter");
  Menu.setApplicationMenu(null);
  nativeTheme.themeSource = "dark"; // the title bar and the right-click menu too
  void app.whenReady().then(() => {
    words = pick(tongue());
    load();
    const ours = pathToFileURL(__dirname).href;
    session.defaultSession.setPermissionRequestHandler((contents, permission, answer, details) => answer(contents?.getURL().startsWith(ours) && permission === "media" && !details.mediaTypes?.includes("video")));
    session.defaultSession.setPermissionCheckHandler((_contents, permission, origin) => permission === "media" && origin.startsWith("file:"));
    handle();
    showMain();
    if (kept.pro.on || kept.pro.at > 0) void checkPro();
    void checkStore();
  });
  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", () => {
    leaving = true;
    if (kept) saveNow();
    stopSpeech();
  });
}
