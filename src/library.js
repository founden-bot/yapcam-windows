/* The main window: the scripts on this computer, one of them open to write in. */
const lib = globalThis.YapCamLib;
const $ = (id) => document.getElementById(id);
const FROM = "utm_source=windows-app&utm_medium=microsoft-store";

let scripts = [];
let open = null; // { id, title, text }
let prefs = null;
let access = null;

const nameOf = (script) => script.title.trim() || script.text.trim().split(/\s+/).slice(0, 6).join(" ") || t("newScript");
function length(text) {
  const words = lib.countWords(text);
  const seconds = Math.round((words / prefs.wpm) * 60);
  return { words, time: seconds < 60 ? t("sec", { s: seconds }) : t("min", { m: Math.floor(seconds / 60), s: String(seconds % 60).padStart(2, "0") }) };
}

function drawList() {
  $("list").replaceChildren(
    ...scripts.map((script) => {
      const button = document.createElement("button");
      const name = document.createElement("b");
      const size = document.createElement("span");
      name.textContent = nameOf(script);
      const { words, time } = length(script.text);
      size.textContent = words ? t("words", { n: words, time }) : t("empty");
      button.append(name, size);
      button.setAttribute("aria-current", String(script.id === open.id));
      button.addEventListener("click", () => show(script));
      return button;
    }),
  );
}
function drawCount() {
  const { words, time } = length($("text").value);
  $("count").textContent = words ? t("count", { n: words, time, wpm: prefs.wpm }) : "";
  $("read").disabled = $("record").disabled = !words;
}
function drawPlan(failed = false) {
  $("plan").hidden = access.pro;
  // Where the Microsoft Store sells Follow voice, that is the first way to pay; Web Pro, which has more, stays beside it.
  const { left, price } = access;
  $("planText").textContent = failed ? t("storeFailed") : price ? t("storeLeft", { n: left }) : t(left > 1 ? "readsLeft" : left ? "readLeft" : "readsUsed", { n: left });
  $("buy").hidden = !price;
  if (price) $("buy").textContent = t("storeBuy", { price });
  $("buy").classList.toggle("primary", !left);
  $("pro").classList.toggle("quiet", Boolean(price));
}

function show(script) {
  void keepNow();
  open = script;
  $("title").value = script.title;
  $("text").value = script.text;
  $("text").scrollTop = 0;
  $("parts").hidden = true;
  drawList();
  drawCount();
}

let keeping = null;
async function keepNow() {
  clearTimeout(keeping);
  if (keeping === null) return;
  keeping = null;
  const script = open;
  Object.assign(script, { title: $("title").value, text: $("text").value });
  const saved = await window.yapcam.saveScript({ id: script.id, title: script.title, text: script.text });
  script.id = saved.id;
  drawList();
}
function edited() {
  clearTimeout(keeping);
  keeping = setTimeout(() => void keepNow(), 500);
  drawCount();
}

async function add(title = "", text = "") {
  await keepNow();
  const script = await window.yapcam.saveScript({ title, text });
  scripts.unshift(script);
  show(script);
}

async function openFile(file) {
  if (!file) return;
  try {
    const { title, parts } = await lib.readScriptFile(file);
    await add(title, parts[0].text);
    const row = $("parts");
    row.replaceChildren();
    const use = (part, button) => {
      $("text").value = part.text;
      $("text").scrollTop = 0;
      for (const one of row.querySelectorAll("button")) one.setAttribute("aria-pressed", String(one === button));
      edited();
    };
    if (parts.length > 1) {
      for (const part of parts) {
        const button = document.createElement("button");
        button.textContent = part.label;
        button.setAttribute("aria-pressed", String(part === parts[0]));
        button.addEventListener("click", () => use(part, button));
        row.append(button);
      }
    }
    if (parts[0].cut) row.append(t("long"));
    row.hidden = !row.childNodes.length;
  } catch (error) {
    // The reader says in English what is wrong with a file (locked, too large, a picture of text).
    const why = error?.name === "ScriptFileError" ? error.message : lib.SCRIPT_FILE_PROBLEMS.broken;
    $("parts").replaceChildren(document.documentElement.lang === "en" ? why : t("unreadable"));
    $("parts").hidden = false;
  }
}

$("title").addEventListener("input", edited);
$("text").addEventListener("input", edited);
$("new").addEventListener("click", async () => {
  await add();
  $("text").focus();
});
$("picker").accept = lib.SCRIPT_FILE_ACCEPT;
$("file").addEventListener("click", () => $("picker").click());
$("picker").addEventListener("change", () => {
  void openFile($("picker").files[0]);
  $("picker").value = "";
});
$("read").addEventListener("click", async () => {
  if (keeping === null) keeping = 0; // What is on the page now is what is read.
  await keepNow();
  await window.yapcam.openPrompter(open.id);
});
$("record").addEventListener("click", () => {
  const text = $("text").value.trim();
  // The script travels behind the # of the address, which a browser never sends to a server.
  const script = text.length <= lib.MAX_FRAGMENT_CHARS ? `#s=${lib.scriptToFragment(text)}` : "";
  window.yapcam.open(`https://yapcam.cc/teleprompter?mode=record&${FROM}${script}`);
});
$("delete").addEventListener("click", () => $("sure").showModal());
$("no").addEventListener("click", () => $("sure").close());
$("yes").addEventListener("click", async () => {
  $("sure").close();
  clearTimeout(keeping);
  keeping = null;
  scripts = await window.yapcam.deleteScript(open.id);
  show(scripts[0]);
});
$("about").addEventListener("click", () => $("info").showModal());
$("ok").addEventListener("click", () => $("info").close());
$("pro").addEventListener("click", () => window.yapcam.openPro());
$("buy").addEventListener("click", async () => {
  $("buy").disabled = true;
  const outcome = await window.yapcam.buyInStore();
  $("buy").disabled = false;
  if (outcome === "network" || outcome === "server") drawPlan(true);
});
const answerRating = (yes) => {
  $("rating").hidden = true;
  window.yapcam.answerRating(yes);
};
$("rate").addEventListener("click", () => answerRating(true));
$("rateApp").addEventListener("click", () => answerRating(true));
$("notNow").addEventListener("click", () => answerRating(false));
for (const link of document.querySelectorAll("[data-url]")) link.addEventListener("click", () => window.yapcam.open(link.dataset.url));

let over = null;
document.addEventListener("dragover", (event) => {
  if (!event.dataTransfer?.types.includes("Files")) return;
  event.preventDefault();
  $("drop").hidden = false;
  clearTimeout(over);
  over = setTimeout(() => ($("drop").hidden = true), 250);
});
document.addEventListener("drop", (event) => {
  if (!event.dataTransfer?.files.length) return;
  event.preventDefault();
  $("drop").hidden = true;
  void openFile(event.dataTransfer.files[0]);
});
window.addEventListener("blur", () => void keepNow());
window.yapcam.onPro((next) => {
  access = next;
  drawPlan();
});
window.yapcam.onRating((ask) => ($("rating").hidden = !ask));
window.yapcam.onPrefs((next) => {
  prefs = next;
  drawCount();
  drawList();
});

void window.yapcam.state().then((state) => {
  ({ scripts, prefs, access } = state);
  $("version").textContent = t("version", { n: state.version });
  open = scripts.find((script) => script.id === state.current) ?? scripts[0];
  show(open);
  drawPlan();
  $("rating").hidden = !state.rating;
  document.documentElement.dataset.ready = "yes";
});
