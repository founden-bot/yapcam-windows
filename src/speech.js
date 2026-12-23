// Turns the microphone into words, on this computer, in a process of its own. Audio arrives over a port from the
// prompter window; the words go back over the same port. Nothing is stored and nothing leaves the computer.
const path = require("node:path");
const sherpa = require("sherpa-onnx-node");

let recognizer = null;
let loadedFrom = null;
let stream = null;
let port = null;
let last = "";

function load(dir) {
  if (loadedFrom === dir) return;
  recognizer = new sherpa.OnlineRecognizer({
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: {
      transducer: { encoder: path.join(dir, "encoder.onnx"), decoder: path.join(dir, "decoder.onnx"), joiner: path.join(dir, "joiner.onnx") },
      tokens: path.join(dir, "tokens.txt"),
      numThreads: 2,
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
    last = "";
    port.start();
    port.postMessage({ type: "ready" });
  } catch (error) {
    loadedFrom = null;
    port.start();
    port.postMessage({ type: "failed", message: String(error && error.message ? error.message : error) });
  }
});
