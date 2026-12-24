# YapCam Teleprompter for Windows

A teleprompter that floats above every other window, right under your webcam, and follows your voice. The speech recognition runs on your own computer: no sound and no words are sent anywhere.

- Follows your voice while you read, waits when you pause, and finds you again when you skip a line. English is built in; German, Spanish and French are fetched once when you first use them (about 71 MB, Spanish 156 MB), and 29 other languages, from Arabic to Vietnamese, share one larger model (682 MB). While that one arrives, and in any other language, the script moves at your speed while you speak.
- Other people do not see it when you share your screen (a switch in its settings).
- Opens Word, PowerPoint, OpenDocument, RTF and text files. PowerPoint files bring their speaker notes.
- Shortcuts that work from any app: Alt+Shift+P play, V follow voice, Up and Down speed, Left and Right paragraph, R start again, Y show or hide, C click through the window.

Get it from the [Microsoft Store](https://apps.microsoft.com/detail/9PP6R64C0QFC). More at [yapcam.cc](https://yapcam.cc).

## What is in here

| Path | What it is |
| --- | --- |
| `src/main.js` | Windows, shortcuts, what is kept on this computer |
| `src/prompter.*` | The floating prompter |
| `src/library.*` | The window with your scripts |
| `src/speech.js` | Speech recognition, in a process of its own |
| `src/store.js`, `native/store.cc` | Buying in the Microsoft Store's own window, and what was bought there |
| `src/lib.js` | The matching of voice and script, and the file reader, packed from yapcam.cc's own code |
| `test/` | The checks that run on a real Windows desktop at every change |
