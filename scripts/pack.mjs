// The app as a folder with YapCam Teleprompter.exe in it, then what the Microsoft Store package is made from (out/package).
import { packager } from "@electron/packager";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const { version } = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const KEEP = ["/package.json", "/src", "/node_modules", "/LICENSE.txt", "/NOTICE.md", "/licenses"];
const DEV = ["electron", "node-gyp", "playwright-core", "esbuild", "franc", "opencc-js", "@electron", ".bin"];

const [app] = await packager({
  dir: root,
  name: "YapCam Teleprompter",
  platform: "win32",
  arch: "x64",
  out: path.join(root, "out"),
  overwrite: true,
  icon: path.join(root, "msix", "icon.ico"),
  asar: { unpackDir: "node_modules/sherpa-onnx-win-x64" },
  extraResource: [path.join(root, "models"), path.join(root, "native", "build", "Release", "yapcam_store.node")],
  appCopyright: "O-mega Enterprise, Inc.",
  win32metadata: { CompanyName: "O-mega Enterprise, Inc.", FileDescription: "YapCam Teleprompter", ProductName: "YapCam Teleprompter" },
  ignore: (file) => {
    if (!file) return false;
    if (!KEEP.some((one) => file === one || file.startsWith(`${one}/`))) return true;
    return DEV.some((one) => file.startsWith(`/node_modules/${one}`));
  },
});

// The languages of Chromium's own menus: the app shows none of them, and they are a sixth of its files.
const locales = path.join(app, "locales");
for (const file of fs.readdirSync(locales)) if (file !== "en-US.pak") fs.rmSync(path.join(locales, file));

const pack = path.join(root, "out", "package");
fs.rmSync(pack, { recursive: true, force: true });
fs.cpSync(app, pack, { recursive: true });
fs.cpSync(path.join(root, "msix", "Assets"), path.join(pack, "Assets"), { recursive: true });
fs.writeFileSync(path.join(pack, "AppxManifest.xml"), fs.readFileSync(path.join(root, "msix", "AppxManifest.xml"), "utf8").replace("{VERSION}", `${version}.0`));
console.log(app);
