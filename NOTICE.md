# What YapCam Teleprompter for Windows is built with

- **Speech models**: the community models of [Kroko ASR](https://huggingface.co/Banafo/Kroko-ASR) by Banafo, licensed under [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/), in the form converted for sherpa-onnx (`csukuangfj/sherpa-onnx-streaming-zipformer-<language>-kroko-2025-08-06` on Hugging Face). The files are unchanged, and the ones the app fetches are in this repository's release `models-1` under the same license.
- **The speech model for all other languages**: [NVIDIA Nemotron 3.5 ASR streaming 0.6b](https://huggingface.co/nvidia/nemotron-3.5-asr-streaming-0.6b) by NVIDIA Corporation, licensed under the [OpenMDW License Agreement 1.1](licenses/OpenMDW-1.1.txt), in the form converted for sherpa-onnx (`sherpa-onnx-nemotron-3.5-asr-streaming-0.6b-560ms-int8-2026-06-11` in [its releases](https://github.com/k2-fsa/sherpa-onnx/releases/tag/asr-models)). The files are unchanged; the app fetches them from this repository's release `models-2`, where the license is beside them.
- **sherpa-onnx** by Xiaomi Corporation and contributors, [Apache License 2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE), with ONNX Runtime by Microsoft (MIT).
- **Electron** (MIT) and Chromium, whose licenses are in `LICENSES.chromium.html` beside the app.
- **franc** by Titus Wormer (MIT), which tells the language a script is written in.
- The table of traditional and simplified Chinese characters is from [OpenCC](https://github.com/BYVoid/OpenCC) (Apache License 2.0), by way of `opencc-js` (MIT).
- The recording in `test/reading.wav` is a [LibriVox](https://archive.org/details/gettysburg_address4_librivox) reading of the Gettysburg Address, in the public domain.
- The recordings in `test/dutch.wav` are six sentences of [FLEURS](https://huggingface.co/datasets/google/fleurs) by Google, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), put one after another and made louder.
