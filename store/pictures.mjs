// The Microsoft Store pictures: `node store/pictures.mjs <folder with the checks' pictures> <out folder>`.
// Every app window in them is a real capture from the Windows build (test/app.mjs pictures); the scene behind is drawn.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const [from, out] = process.argv.slice(2).map((one) => path.resolve(one));
const { languages } = JSON.parse(fs.readFileSync(new URL("listing.json", import.meta.url), "utf8"));
const picture = (file, type = "png") => `data:image/${type};base64,${fs.readFileSync(file).toString("base64")}`;
const person = picture(new URL("../../apps/app/public/demo/presenter.jpg", import.meta.url), "jpeg");
const SIDES = {
  en: ["What you see", "What they see"], de: ["Was du siehst", "Was die anderen sehen"], es: ["Lo que ves tú", "Lo que ven los demás"], fr: ["Ce que vous voyez", "Ce que voient les autres"],
  it: ["Quello che vedi tu", "Quello che vedono gli altri"], pt: ["O que você vê", "O que os outros veem"], nl: ["Wat jij ziet", "Wat de anderen zien"], sv: ["Det du ser", "Det de andra ser"],
  da: ["Det, du ser", "Det, de andre ser"], nb: ["Det du ser", "Det de andre ser"], pl: ["Co widzisz Ty", "Co widzą inni"], tr: ["Senin gördüğün", "Başkalarının gördüğü"],
  ja: ["あなたに見える画面", "相手に見える画面"], ko: ["내가 보는 화면", "상대방이 보는 화면"], "zh-hant": ["你看到的畫面", "其他人看到的畫面"],
  uk: ["Що бачите ви", "Що бачать інші"], cs: ["Co vidíte vy", "Co vidí ostatní"], fi: ["Mitä sinä näet", "Mitä muut näkevät"], hu: ["Amit te látsz", "Amit a többiek látnak"], ro: ["Ce vezi tu", "Ce văd ceilalți"],
  el: ["Τι βλέπετε εσείς", "Τι βλέπουν οι άλλοι"], vi: ["Bạn nhìn thấy", "Người khác nhìn thấy"], sk: ["Čo vidíte vy", "Čo vidia ostatní"], hr: ["Što vidite vi", "Što vide drugi"],
};

const call = `<div class="call"><img class="blur" src="${person}"><img src="${person}"></div>`;
const scenes = (lang) => {
  const of = (name) => picture(path.join(from, `${lang}-${name}.png`));
  return [
    `<div class="screen tall">${call}<img class="prompter" src="${of("listening")}"></div>`,
    `<img class="large" src="${of("listening")}">`,
    `<div class="two"><figure><div class="screen small">${call}<img class="prompter" src="${of("listening")}"></div><figcaption>${SIDES[lang][0]}</figcaption></figure><figure><div class="screen small">${call}</div><figcaption>${SIDES[lang][1]}</figcaption></figure></div>`,
    `<img class="main" src="${of("main")}">`,
    `<img class="large" src="${of("settings")}">`,
  ];
};
const css = `
*{box-sizing:border-box;margin:0}
body{width:1920px;height:1080px;overflow:hidden;background:radial-gradient(1200px 700px at 50% 112%,#24539e 0,#132341 48%,#0b0e14 100%);color:#fff;font-family:"Avenir Next","Segoe UI","Hiragino Sans","Apple SD Gothic Neo","PingFang TC",sans-serif;display:flex;flex-direction:column;align-items:center}
.rest{flex:1;display:flex;align-items:center;justify-content:center;padding-bottom:56px}.rest:has(.tall){align-items:flex-end;padding:0}
h1{margin:62px 0 44px;font-size:66px;line-height:1.1;font-weight:600;letter-spacing:-.025em;text-align:center;max-width:1700px}
.screen{position:relative;width:1480px;height:872px;border-radius:26px 26px 0 0;background:linear-gradient(150deg,#d8e2f0,#aebfd8);padding:96px 0 0;box-shadow:0 40px 120px #0009;overflow:hidden}
.call{position:relative;width:1240px;height:800px;margin:0 auto;border-radius:18px;overflow:hidden;background:#1a1d24;box-shadow:0 24px 60px #0006}
.call img{position:absolute;width:520px;left:360px;top:110px;-webkit-mask-image:linear-gradient(90deg,#0000,#000 14%,#000 86%,#0000),linear-gradient(#0000,#000 9%);-webkit-mask-composite:source-in}.call .blur{width:1500px;left:-130px;top:-700px;filter:blur(46px) brightness(.6);-webkit-mask-image:none}
.prompter{position:absolute;top:18px;left:50%;width:880px;margin-left:-440px;filter:drop-shadow(0 18px 40px #0008)}
.large{width:1560px;filter:drop-shadow(0 40px 90px #000a)}
.main{width:1260px;border-radius:16px;box-shadow:0 40px 120px #000a,0 0 0 1px #ffffff24}
.two{display:flex;gap:44px}
figure{width:860px}figcaption{margin-top:26px;font-size:36px;font-weight:500;text-align:center;color:#cfe0ff}
.small{width:860px;height:640px;border-radius:22px;padding:60px 0 0}.small .call{width:760px;height:580px;border-radius:14px 14px 0 0}.small .call img{width:372px;left:194px;top:92px}.small .call .blur{width:900px;left:-70px;top:-420px}.small .prompter{width:620px;margin-left:-310px;top:14px}
`;
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
await Promise.all(
  Object.entries(languages).map(async ([tag, { captions }]) => {
    const lang = SIDES[tag] ? tag : tag.slice(0, 2);
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    for (const [i, scene] of scenes(lang).entries()) {
      await page.setContent(`<html lang="${tag}"><style>${css}</style><h1>${captions[i]}</h1><div class="rest">${scene}</div>`, { waitUntil: "load" });
      await page.screenshot({ path: path.join(out, `${lang}-${i + 1}.png`) });
    }
    await page.close();
  }),
);
await browser.close();
