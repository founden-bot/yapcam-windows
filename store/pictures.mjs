// The Microsoft Store pictures: `node store/pictures.mjs <folder with the checks' pictures> <out folder>`.
// Every app window in them is a real capture from the Windows build (test/app.mjs pictures); the scene behind is drawn.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const [from, out] = process.argv.slice(2).map((one) => path.resolve(one));
const { languages } = JSON.parse(fs.readFileSync(new URL("listing.json", import.meta.url), "utf8"));
const picture = (file, type = "png") => `data:image/${type};base64,${fs.readFileSync(file).toString("base64")}`;
const person = picture(new URL("../../apps/app/public/demo/presenter.jpg", import.meta.url), "jpeg");
const SIDES = { en: ["What you see", "What they see"], de: ["Was du siehst", "Was die anderen sehen"], es: ["Lo que ves tú", "Lo que ven los demás"], fr: ["Ce que vous voyez", "Ce que voient les autres"] };

const call = `<div class="call"><img src="${person}"><i></i></div>`;
const scenes = (lang) => {
  const of = (name) => picture(path.join(from, `${lang}-${name}.png`));
  return [
    `<div class="screen">${call}<img class="prompter" src="${of("listening")}"></div>`,
    `<img class="large" src="${of("listening")}">`,
    `<div class="two"><figure><div class="screen small">${call}<img class="prompter" src="${of("listening")}"></div><figcaption>${SIDES[lang][0]}</figcaption></figure><figure><div class="screen small">${call}</div><figcaption>${SIDES[lang][1]}</figcaption></figure></div>`,
    `<img class="main" src="${of("main")}">`,
    `<img class="large" src="${of("settings")}">`,
  ];
};
const css = `
*{box-sizing:border-box;margin:0}
body{width:1920px;height:1080px;overflow:hidden;background:radial-gradient(1200px 700px at 50% 112%,#24539e 0,#132341 48%,#0b0e14 100%);color:#fff;font-family:"Avenir Next","Segoe UI",sans-serif;display:flex;flex-direction:column;align-items:center}
h1{margin:62px 0 44px;font-size:66px;line-height:1.1;font-weight:600;letter-spacing:-.025em;text-align:center;max-width:1700px}
.screen{position:relative;width:1420px;height:850px;border-radius:26px 26px 0 0;background:linear-gradient(150deg,#d8e2f0,#aebfd8);padding:210px 0 0;box-shadow:0 40px 120px #0009;overflow:hidden}
.call{position:relative;width:1080px;height:700px;margin:0 auto;border-radius:18px;overflow:hidden;background:#1a1d24;box-shadow:0 24px 60px #0006}
.call img{position:absolute;width:100%;top:-560px}
.call i{position:absolute;left:50%;bottom:40px;width:74px;height:74px;margin-left:-37px;border-radius:50%;background:#e5484d;box-shadow:-100px 0 0 #ffffff2e,100px 0 0 #ffffff2e}
.prompter{position:absolute;top:26px;left:50%;width:900px;margin-left:-450px;filter:drop-shadow(0 18px 40px #0008)}
.large{width:1560px;filter:drop-shadow(0 40px 90px #000a)}
.main{width:1260px;border-radius:16px;box-shadow:0 40px 120px #000a,0 0 0 1px #ffffff24}
.two{display:flex;gap:44px}
figure{width:860px}figcaption{margin-top:26px;font-size:36px;font-weight:500;text-align:center;color:#cfe0ff}
.small{width:860px;height:620px;border-radius:22px;padding:120px 0 0}.small .call{width:720px;height:520px}.small .call img{top:-390px}.small .call i{bottom:44px;transform:scale(.7)}.small .prompter{width:640px;margin-left:-320px;top:18px}
`;
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
await Promise.all(
  Object.entries(languages).map(async ([tag, { captions }]) => {
    const lang = tag.slice(0, 2);
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    for (const [i, scene] of scenes(lang).entries()) {
      await page.setContent(`<style>${css}</style><h1>${captions[i]}</h1>${scene}`, { waitUntil: "load" });
      await page.screenshot({ path: path.join(out, `${lang}-${i + 1}.png`) });
    }
    await page.close();
  }),
);
await browser.close();
