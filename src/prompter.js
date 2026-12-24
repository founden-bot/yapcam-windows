/* The floating prompter. One number says where the reader is: `at`, counted in words with a fraction, so a steady scroll,
   a voice and a hand on the wheel all move the same thing, and the text glides instead of jumping line by line. */
const lib = globalThis.YapCamLib;
const $ = (id) => document.getElementById(id);
const panel = $("panel");
const stage = $("stage");
const text = $("text");

let script = null;
let prefs = null;
let access = null;
let languages = [];
let words = []; // { text, key, el }
let lines = []; // { top, first, count } of the text as it is laid out now
let at = 0;
let mode = "still"; // still | play | voice
let through = false;

// ---- The text ----

function render() {
  text.textContent = "";
  words = [];
  for (const line of script.text.split(/\n+/)) {
    if (!line.trim()) continue;
    const p = document.createElement("p");
    p.dir = "auto";
    if (/^\s*\[[^\]]*\]\s*$/.test(line)) {
      // A mark such as [SLIDE 2] is shown and never waited for.
      p.className = "cue";
      p.textContent = line.trim().slice(1, -1);
    } else {
      for (const { text: word, space } of lib.splitWords(line)) {
        const el = document.createElement("span");
        el.className = "word";
        el.dataset.at = String(words.length);
        el.textContent = word;
        p.append(el);
        if (space) p.append(" ");
        words.push({ text: word, key: lib.wordKey(word), el });
      }
    }
    text.append(p);
  }
  if (!words.length) {
    const p = document.createElement("p");
    p.className = "cue";
    p.textContent = t("emptyScript");
    text.append(p);
  }
  measure();
}

function measure() {
  lines = [];
  for (let i = 0; i < words.length; i++) {
    const { el } = words[i];
    const top = el.offsetTop + el.offsetHeight / 2;
    const line = lines[lines.length - 1];
    if (line && Math.abs(line.top - top) < el.offsetHeight / 2) line.count++;
    else lines.push({ top, first: i, count: 1 });
  }
  place();
}

/** How far down the text word `where` is, gliding from each line to the next. */
function depth(where) {
  if (!lines.length) return 0;
  let low = 0;
  let high = lines.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (lines[middle].first <= where) low = middle;
    else high = middle - 1;
  }
  const line = lines[low];
  const next = lines[low + 1] ? lines[low + 1].top : line.top + words[line.first].el.offsetHeight;
  return line.top + (next - line.top) * Math.min(1, Math.max(0, (where - line.first) / line.count));
}

/** The word at this depth: the other way round, for the wheel. */
function wordAt(y) {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].top > y && i > 0) continue;
    const next = lines[i + 1] ? lines[i + 1].top : lines[i].top + words[lines[i].first].el.offsetHeight;
    return lines[i].first + lines[i].count * Math.min(1, Math.max(0, (y - lines[i].top) / (next - lines[i].top)));
  }
  return 0;
}

let said = 0;
function place() {
  const y = stage.clientHeight * 0.3 - depth(at);
  text.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
  const now = Math.min(words.length, mode === "still" && at < 1 ? 0 : Math.floor(at + 0.001));
  for (let i = Math.min(said, now); i < Math.max(said, now); i++) words[i]?.el.classList.toggle("said", i < now);
  said = now;
}

let from = 0; // where this reading began
let told = false; // this reading was counted as a script read out
/** A script counts as read out when most of it went by in one go, whether or not its last line was reached. */
function readOut() {
  if (told || at - from < 40 || at < words.length * 0.7) return;
  told = true;
  window.yapcam.readOut();
}

function goTo(where) {
  // What is passed over by hand was not read out.
  from = where < from ? where : from + Math.max(0, where - at);
  if (where < 10) told = false;
  at = Math.max(0, Math.min(words.length, where));
  voiceAt = Math.round(at);
  goal = at;
  pace.length = 0;
  place();
}

// ---- Moving ----

let frame = null;
let before = 0;
function run() {
  if (frame === null) {
    before = 0;
    frame = requestAnimationFrame(tick);
  }
}
function tick(now) {
  frame = null;
  const dt = before ? Math.min(0.1, (now - before) / 1000) : 0;
  before = now;
  if (mode === "play") {
    at += (prefs.wpm / 60) * dt;
  } else if (mode === "voice") {
    if (listening?.paced) {
      if (speaking) at += (prefs.wpm / 60) * dt;
      goal = at;
    } else {
      // Between two answers of the recognizer the text goes on at the reader's own speed, for as long as they speak.
      if (speaking) goal = Math.max(goal, Math.min(voiceAt + wordsPerSecond() * Math.min(1.7, (now - heardAt) / 1000), words.length));
      at += (goal - at) * (1 - Math.exp(-dt / 0.32));
    }
  }
  if (at >= words.length && mode !== "still") {
    at = words.length;
    place();
    finish();
    return;
  }
  place();
  if (mode !== "still") frame = requestAnimationFrame(tick);
}

function setMode(next) {
  if (mode === "still" && next !== "still") {
    from = at;
    if (at < 10) told = false;
  } else if (next === "still") readOut();
  mode = next;
  window.yapcam.reading(next !== "still");
  panel.classList.toggle("reading", next !== "still");
  $("playText").textContent = t(next === "play" ? "pause" : "play");
  $("playIcon").setAttribute("d", next === "play" ? "M7 5h4v14H7zM13 5h4v14h-4z" : "M7 4.5v15l12-7.5z");
  $("voice").setAttribute("aria-pressed", String(next === "voice"));
  $("voiceText").textContent = t(next === "voice" ? "listening" : "follow");
  if (next !== "still") run();
}

function finish() {
  stopVoice();
  setMode("still");
  say(t("end"));
}

function togglePlay() {
  $("offer").hidden = true;
  if (mode === "play") {
    setMode("still");
    say("");
    return;
  }
  stopVoice();
  if (at >= words.length) goTo(0);
  say("");
  setMode("play");
}

// ---- Follow voice ----

let listening = null; // { stop, paced }
let attempt = 0;
let speaking = false;
let voiceAt = 0; // the next word the reader is expected to say
let goal = 0;
let heardAt = 0;
let loose = false; // moved by hand: the reader may be some way before or after
let kept = []; // the last words of the sentence before
const pace = []; // { t, at }: where the voice was over the last seconds

function wordsPerSecond() {
  const first = pace[0];
  const last = pace[pace.length - 1];
  const measured = first && last && last.t - first.t > 1500 ? (last.at - first.at) / ((last.t - first.t) / 1000) : 2.3;
  return Math.max(1.2, Math.min(4.2, measured));
}

function heard(words_) {
  const next = lib.followVoice([...kept, ...lib.heardKeys(words_)], words, voiceAt, loose ? 60 : undefined);
  if (next === null) return;
  const now = performance.now();
  heardAt = now;
  if (next === voiceAt && !loose) return;
  const jumped = next < voiceAt || next > voiceAt + 14 || loose;
  loose = false;
  voiceAt = next;
  if (jumped) {
    pace.length = 0;
    goal = next;
  } else goal = Math.max(goal, next);
  pace.push({ t: now, at: next });
  while (pace.length > 2 && now - pace[0].t > 9000) pace.shift();
  if (!listening?.counted && next - listening.from >= 10) {
    listening.counted = true;
    void window.yapcam.voiceUsed().then((next) => (access = next));
  }
}

const ownLanguage = ((code) => (["no", "nn"].includes(code) ? "nb" : code))(window.yapcam.tongue.toLowerCase().split("-")[0]);
const tooSlow = new Set(); // models this computer cannot keep up with, until the prompter is opened again
let fetched = 0; // percent
const learningText = ({ size }) => t("learning", { n: fetched, mb: Math.round(size / 1e6) });
const arrived = (model) => languages.filter((one) => one.model === model).forEach((one) => (one.ready = true));

/** The language to listen in: the one chosen, the one the script is written in, or this computer's. */
function voiceLanguage() {
  if (prefs.language !== "auto") return prefs.language;
  return lib.languageOf(script.text, ownLanguage) ?? ownLanguage;
}

/** Paid in the Microsoft Store where it is sold there, else on yapcam.cc. */
function drawOffer(failed = false) {
  $("offerBody").textContent = t(access.price ? "storeBody" : failed ? "storeFailed" : "offerBody");
  $("buy").textContent = access.price ? t("storeBuy", { price: access.price }) : t("seePro");
}

async function toggleVoice() {
  if (mode === "voice") {
    stopVoice();
    setMode("still");
    say("");
    return;
  }
  if (!words.length) return;
  setMode("still");
  const mine = ++attempt;
  access = await window.yapcam.voiceBegin();
  if (mine !== attempt) return;
  if (!access.pro && !access.left) {
    drawOffer();
    $("settings").hidden = true;
    $("offer").hidden = false;
    $("buy").focus();
    return;
  }
  const lang = voiceLanguage();
  const known = languages.find((one) => one.code === lang);
  // The large model takes minutes to fetch, so nobody waits for it: the text moves at their speed until it is here.
  const learning = known && !known.ready && known.size > 300e6;
  let paced = !known || learning || tooSlow.has(known.model);
  if (known && !known.ready && !learning) {
    say(t("fetching", { language: languageName(lang), n: 0 }));
    const got = await window.yapcam.voiceModel(lang);
    if (mine !== attempt) return;
    if (got.ok) arrived(known.model);
    else paced = true;
  }
  let microphone;
  try {
    microphone = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (error) {
    if (mine === attempt) say(t(error.name === "NotFoundError" ? "noMicrophone" : "closedMicrophone"));
    return;
  }
  if (mine !== attempt) {
    for (const track of microphone.getTracks()) track.stop();
    return;
  }
  if (at >= words.length) goTo(0);
  await listen(microphone, lang, paced, learning ? learningText(known) : !paced ? t("preparing") : t(!known ? "paced" : tooSlow.has(known.model) ? "slowPc" : "pacedOffline"));
  if (!learning) return;
  const got = await window.yapcam.voiceModel(lang);
  if (got.ok) arrived(known.model);
  if (mine !== attempt) return;
  if (got.ok) window.yapcam.voiceStart(lang);
  else say(t("pacedOffline"));
}

const WORKLET = `registerProcessor("ears", class extends AudioWorkletProcessor {
  constructor() { super(); this.block = new Float32Array(800); this.fill = 0; }
  process([[channel]]) {
    if (channel) for (const sample of channel) {
      this.block[this.fill++] = sample;
      if (this.fill === 800) { this.port.postMessage(this.block); this.block = new Float32Array(800); this.fill = 0; }
    }
    return true;
  }
});`;

async function listen(microphone, lang, paced, status) {
  const mine = attempt;
  const context = new AudioContext({ sampleRate: 16000 });
  const gate = new lib.SpeechGate();
  let port = null;
  let clock = 0;
  const onPort = (event) => {
    if (event.data?.type !== "voice:port") return;
    port = event.ports[0];
    port.onmessage = ({ data }) => {
      if (mine !== attempt) return;
      if (data.type === "ready") {
        if (listening.paced) {
          // The model came while they were reading: from here on it listens.
          listening.paced = false;
          voiceAt = Math.round(at);
          goal = at;
          heardAt = performance.now();
          loose = true;
        }
        say(t("here"));
      }
      else if (data.type === "words") heard(data.text);
      else if (data.type === "end") kept = [];
      else if (data.type === "failed") {
        console.error("speech:", data.message);
        listening.paced = true;
        say(t("paced"));
      } else if (data.type === "slow" && !listening.paced) {
        tooSlow.add(languages.find((one) => one.code === lang).model);
        listening.paced = true;
        window.yapcam.voiceStop();
        say(t("slowPc"));
      }
    };
  };
  window.addEventListener("message", onPort);
  listening = {
    paced,
    counted: false,
    from: Math.round(at),
    stop() {
      window.removeEventListener("message", onPort);
      for (const track of microphone.getTracks()) track.stop();
      port?.close();
      window.yapcam.voiceStop();
      void context.close();
    },
  };
  voiceAt = Math.round(at);
  goal = at;
  heardAt = performance.now();
  kept = [];
  pace.length = 0;
  speaking = false;
  say(status);
  setMode("voice");
  const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
  await context.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);
  if (mine !== attempt) return;
  const ears = new AudioWorkletNode(context, "ears", { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1 });
  ears.port.onmessage = ({ data: block }) => {
    if (mine !== attempt) return;
    let sum = 0;
    for (const sample of block) sum += sample * sample;
    clock += 50;
    speaking = gate.push(Math.max(-100, 10 * Math.log10(sum / block.length + 1e-10)), clock);
    port?.postMessage(block);
    if (listening.paced && !listening.counted && at - listening.from >= 10) {
      listening.counted = true;
      void window.yapcam.voiceUsed().then((next) => (access = next));
    }
  };
  context.createMediaStreamSource(microphone).connect(ears);
  if (!paced) window.yapcam.voiceStart(lang);
}

function stopVoice() {
  attempt++;
  listening?.stop();
  listening = null;
  speaking = false;
}

// ---- By hand ----

function byHand(where) {
  goTo(where);
  loose = true;
  heardAt = performance.now();
}
stage.addEventListener("wheel", (event) => {
  event.preventDefault();
  if (event.ctrlKey) return void change({ fontSize: Math.max(18, Math.min(72, prefs.fontSize - Math.sign(event.deltaY) * 2)) });
  byHand(wordAt(depth(at) + event.deltaY * 0.6));
}, { passive: false });
text.addEventListener("click", (event) => {
  const word = event.target.closest(".word");
  if (word) byHand(Number(word.dataset.at));
});

function paragraph(way) {
  const starts = [...text.querySelectorAll("p")].map((p) => p.querySelector(".word")).filter(Boolean).map((el) => Number(el.dataset.at));
  const now = Math.floor(at + 0.001);
  byHand(way > 0 ? (starts.find((start) => start > now) ?? words.length) : (starts.filter((start) => start < now - 2).pop() ?? 0));
}

// ---- Buttons, shortcuts, settings ----

const say = (message) => {
  $("status").textContent = message;
};

async function change(next) {
  prefs = { ...prefs, ...next };
  apply();
  prefs = await window.yapcam.prefs(next);
}

let laidOut = "";
function apply() {
  text.style.fontSize = `${prefs.fontSize}px`;
  panel.style.setProperty("--ground-opacity", String(prefs.opacity));
  $("flip").classList.toggle("mirror", prefs.mirror);
  $("wpm").textContent = t("wpm", { n: prefs.wpm });
  $("size").value = String(prefs.fontSize);
  $("opacity").value = String(Math.round(prefs.opacity * 100));
  $("hidden").checked = prefs.hidden;
  $("mirror").checked = prefs.mirror;
  $("language").value = prefs.language;
  const layout = `${prefs.fontSize}/${stage.clientWidth}`;
  if (layout !== laidOut) {
    laidOut = layout;
    measure();
  }
}

const faster = (by) => change({ wpm: Math.max(lib.MIN_WPM, Math.min(lib.MAX_WPM, prefs.wpm + by)) });
const commands = {
  play: togglePlay,
  voice: () => void toggleVoice(),
  faster: () => void faster(5),
  slower: () => void faster(-5),
  back: () => paragraph(-1),
  ahead: () => paragraph(1),
  top: () => {
    byHand(0);
    loose = false;
  },
  through: () => {
    through = true;
    say(t("through"));
  },
  solid: () => {
    through = false;
    say("");
  },
};
window.yapcam.onCommand((name) => commands[name]?.());

$("play").addEventListener("click", togglePlay);
$("voice").addEventListener("click", () => void toggleVoice());
$("slower").addEventListener("click", commands.slower);
$("faster").addEventListener("click", commands.faster);
$("edit").addEventListener("click", () => window.yapcam.showMain());
$("close").addEventListener("click", () => {
  readOut();
  window.yapcam.closePrompter();
});
$("gear").addEventListener("click", () => {
  $("settings").hidden = !$("settings").hidden;
  $("gear").setAttribute("aria-expanded", String(!$("settings").hidden));
});
$("size").addEventListener("input", (event) => void change({ fontSize: Number(event.target.value) }));
$("opacity").addEventListener("input", (event) => void change({ opacity: Number(event.target.value) / 100 }));
$("hidden").addEventListener("change", (event) => void change({ hidden: event.target.checked }));
$("mirror").addEventListener("change", (event) => void change({ mirror: event.target.checked }));
$("language").addEventListener("change", (event) => void change({ language: event.target.value }));
$("buy").addEventListener("click", async () => {
  if (!access.price) {
    $("waiting").hidden = false;
    window.yapcam.openPro();
    return;
  }
  $("buy").disabled = true;
  const outcome = await window.yapcam.buyInStore();
  $("buy").disabled = false;
  if (outcome === "network" || outcome === "server") drawOffer(true);
});
$("steady").addEventListener("click", togglePlay);
$("later").addEventListener("click", () => ($("offer").hidden = true));

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const typing = /^(INPUT|SELECT)$/.test(document.activeElement?.tagName ?? "");
  // A presenter remote sends Page Down and Page Up.
  if (event.code === "Escape") {
    $("settings").hidden = true;
    $("offer").hidden = true;
  } else if (typing) return;
  else if (event.code === "PageDown" || (event.code === "Space" && document.activeElement?.tagName !== "BUTTON")) togglePlay();
  else if (event.code === "PageUp") paragraph(-1);
  else if (event.code === "ArrowUp") commands.faster();
  else if (event.code === "ArrowDown") commands.slower();
  else if (event.code === "ArrowLeft") paragraph(-1);
  else if (event.code === "ArrowRight") paragraph(1);
  else if (event.code === "Home") commands.top();
  else return;
  event.preventDefault();
});
// A button pressed with the mouse gives the keys back to the script.
panel.addEventListener("pointerup", (event) => {
  if (event.target.closest("#bar button")) setTimeout(() => stage.focus({ preventScroll: true }), 0);
});

for (const grip of document.querySelectorAll(".grip")) {
  grip.addEventListener("pointerdown", (event) => {
    grip.setPointerCapture(event.pointerId);
    const way = grip.dataset.way;
    window.yapcam.resize("start", way);
    const move = () => window.yapcam.resize("move", way);
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", () => {
      grip.removeEventListener("pointermove", move);
      window.yapcam.resize("end", way);
    }, { once: true });
  });
}
new ResizeObserver(() => prefs && apply()).observe(stage);

window.yapcam.onScript((next) => {
  if (next.id === script.id && next.text === script.text) return;
  const same = next.id === script.id;
  stopVoice();
  setMode("still");
  script = next;
  said = 0;
  render();
  goTo(same ? Math.min(at, words.length) : 0);
});
window.yapcam.onPrefs((next) => {
  prefs = next;
  apply();
});
window.yapcam.onPro((next) => {
  const was = access?.pro;
  access = next;
  if (next.pro && !was) {
    $("offer").hidden = true;
    say(t(next.inStore ? "storeOn" : "proOn"));
  } else if (!$("offer").hidden) drawOffer();
});
window.yapcam.onProgress((model, percent) => {
  fetched = percent;
  const one = languages.find((other) => other.code === voiceLanguage());
  if (one?.model !== model || one.ready) return;
  if (listening?.paced) say(learningText(one));
  else if (mode === "still" && one.size <= 300e6) say(t("fetching", { language: languageName(one.code), n: percent }));
});

void window.yapcam.current().then((state) => {
  ({ script, prefs, access, languages } = state);
  const choose = $("language");
  for (const [value, label] of [
    ["auto", t("scriptLanguage")],
    ...languages.map(({ code, ready, size }) => [code, ready ? languageName(code) : t("once", { language: languageName(code), n: Math.round(size / 1e6) })]).sort(([, a], [, b]) => a.localeCompare(b, document.documentElement.lang)),
    ["none", t("otherLanguage")],
  ]) choose.append(new Option(label, value));
  render();
  apply();
  goTo(0);
  stage.focus({ preventScroll: true });
  document.documentElement.dataset.ready = "yes";
});

// What the checks on a real Windows computer read.
globalThis.__prompter = () => ({ at, mode, words: words.length, speaking, voiceAt, status: $("status").textContent, paced: listening?.paced ?? null, through, access });
