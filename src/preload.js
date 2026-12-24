const { contextBridge, ipcRenderer } = require("electron");

const ask = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);
const tell = (channel) => (...args) => ipcRenderer.send(channel, ...args);
const hear = (channel) => (listener) => ipcRenderer.on(channel, (_event, ...args) => listener(...args));

contextBridge.exposeInMainWorld("yapcam", {
  tongue: (process.argv.find((one) => one.startsWith("--tongue=")) ?? "--tongue=en").slice(9),
  state: ask("state"),
  saveScript: ask("script:save"),
  deleteScript: ask("script:delete"),
  prefs: ask("prefs"),
  openPrompter: ask("prompter:open"),
  current: ask("prompter:current"),
  closePrompter: tell("prompter:close"),
  showMain: tell("main:show"),
  reading: tell("prompter:reading"),
  resize: tell("prompter:resize"),
  open: tell("open"),
  voiceBegin: ask("voice:begin"),
  voiceUsed: ask("voice:used"),
  voiceModel: ask("voice:model"),
  voiceStart: tell("voice:start"),
  voiceStop: tell("voice:stop"),
  readOut: tell("read:out"),
  answerRating: tell("rating:answer"),
  checkPro: ask("pro:check"),
  openPro: tell("pro:open"),
  buyInStore: ask("store:buy"),
  onCommand: hear("command"),
  onScript: hear("script"),
  onPrefs: hear("prefs"),
  onPro: hear("pro"),
  onRating: hear("rating"),
  onProgress: hear("voice:progress"),
});

// The port the speech process listens on goes to the page as it is: a bridge cannot carry one.
ipcRenderer.on("voice:port", (event) => window.postMessage({ type: "voice:port" }, "*", event.ports));
