# What YapCam Teleprompter for Windows is built with

- **Speech models**: the community models of [Kroko ASR](https://huggingface.co/Banafo/Kroko-ASR) by Banafo, licensed under [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/), in the form converted for sherpa-onnx (`csukuangfj/sherpa-onnx-streaming-zipformer-<language>-kroko-2025-08-06` on Hugging Face). The files are unchanged, and the ones the app fetches are in this repository's release `models-1` under the same license.
- **sherpa-onnx** by Xiaomi Corporation and contributors, [Apache License 2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE), with ONNX Runtime by Microsoft (MIT).
- **Electron** (MIT) and Chromium, whose licenses are in `LICENSES.chromium.html` beside the app.
- **franc** by Titus Wormer (MIT), which tells the language a script is written in.
- The recording in `test/reading.wav` is a [LibriVox](https://archive.org/details/gettysburg_address4_librivox) reading of the Gettysburg Address, in the public domain.
