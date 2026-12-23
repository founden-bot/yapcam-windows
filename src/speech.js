// Turns the microphone into words, on this computer, in a process of its own. Audio arrives over a port from the
// prompter window; the words go back over the same port. Nothing is stored and nothing leaves the computer.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const sherpa = require("sherpa-onnx-node");

let recognizer = null;
let loadedFrom = null;
let stream = null;
let port = null;
let last = "";
let busy = 0; // seconds spent on the last stretch of sound
let sound = 0; // and how long that stretch was

function load(dir) {
  if (loadedFrom === dir) return;
  const large = fs.existsSync(path.join(dir, "encoder.int8.onnx"));
  const part = (name) => path.join(dir, large ? `${name}.int8.onnx` : `${name}.onnx`);
  recognizer = new sherpa.OnlineRecognizer({
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: {
      transducer: { encoder: part("encoder"), decoder: part("decoder"), joiner: part("joiner") },
      tokens: path.join(dir, "tokens.txt"),
      // Half of the computer at most: a call or a recording is usually running beside it.
      numThreads: large ? Math.max(2, Math.min(4, Math.floor(os.cpus().length / 2))) : 2,
      provider: "cpu",
      debug: 0,
    },
    decodingMethod: "greedy_search",
    enableEndpoint: true,
    rule1MinTrailingSilence: 2.4,
    rule2MinTrailingSilence: 1.0,
    rule3MinUtteranceLength: 20,
  });
  loadedFrom = dir;
}

function listen(samples) {
  if (!recognizer || !stream) return;
  const began = performance.now();
  stream.acceptWaveform({ sampleRate: 16000, samples });
  while (recognizer.isReady(stream)) recognizer.decode(stream);
  const text = recognizer.getResult(stream).text.trim();
  if (text !== last) {
    last = text;
    if (text) port.postMessage({ type: "words", text });
  }
  if (recognizer.isEndpoint(stream)) {
    if (last) port.postMessage({ type: "end" });
    recognizer.reset(stream);
    last = "";
  }
  busy += (performance.now() - began) / 1000;
  sound += samples.length / 16000;
  if (sound >= 10) {
    // Hearing takes this computer about as long as speaking takes the reader: the text would fall further and further behind.
    if (busy > sound * 0.95) {
      port.postMessage({ type: "slow" });
      stream = null;
    }
    busy = sound = 0;
  }
}

process.parentPort.on("message", ({ data, ports }) => {
  if (data.type !== "start") return;
  port?.close();
  port = ports[0];
  port.on("message", ({ data: samples }) => {
    if (samples instanceof Float32Array) listen(samples);
  });
  try {
    load(data.dir);
    stream = recognizer.createStream();
    if (data.language) stream.setOption("language", data.language);
    last = "";
    busy = sound = 0;
    port.start();
    port.postMessage({ type: "ready" });
  } catch (error) {
    loadedFrom = null;
    port.start();
    port.postMessage({ type: "failed", message: String(error && error.message ? error.message : error) });
  }
});
