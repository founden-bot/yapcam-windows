// Fills Partner Center's own export of the app's Store listings with everything in listing.json, for all languages at
// once, so nobody types them into a form per language (Microsoft: "Import and export store listings for MSIX apps").
//
//   1. Partner Center, the app's overview page: Export listing, save the .csv anywhere.
//   2. node import.mjs <that .csv>      writes listing.csv into this folder, beside pictures/.
//   3. Partner Center: Import listings, Import folder, choose this folder. It must hold no other .csv.
//
// Partner Center matches rows by Field and ID, so both are kept as exported; a language it does not have yet gets a
// column of its own. Nothing is guessed: a field of ours that the export lacks is named at the end.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const [from] = process.argv.slice(2);
if (!from) throw new Error("Usage: node import.mjs <the .csv exported from Partner Center>");
const listing = JSON.parse(fs.readFileSync(path.join(here, "listing.json"), "utf8"));

function parse(text) {
  const rows = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const row = rows.at(-1), c = text[i];
    if (quoted) {
      if (c !== '"') row[row.length - 1] += c;
      else if (text[i + 1] === '"') row[row.length - 1] += text[i++];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push("");
    else if (c === "\n") rows.push([""]);
    else if (c !== "\r") row[row.length - 1] += c;
  }
  return rows.filter((row) => row.some(Boolean));
}
const cell = (text) => (/[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);

const rows = parse(fs.readFileSync(from, "utf8").replace(/^\uFEFF/, ""));
const head = rows[0];
if (head[0] !== "Field") throw new Error(`Not a listing export: its first column is "${head[0]}"`);
const byField = new Map(rows.slice(1).map((row) => [row[0], row]));

/** The column of a language: as exported, by its language alone ("de" for "de-de"), or a new one. */
function columnOf(code) {
  const lower = head.map((name) => name.toLowerCase());
  const same = lower.indexOf(code);
  if (same > 2) return same;
  const alone = code === "zh-hant" ? ["zh-tw"] : [code.split("-")[0]];
  const near = lower.findIndex((name, i) => i > 2 && alone.includes(name));
  if (near > 2) return near;
  head.push(code);
  return head.length - 1;
}

const root = path.basename(here), missing = new Set(), done = [];
for (const [code, words] of Object.entries(listing.languages)) {
  const column = columnOf(code);
  const picture = code === "zh-hant" ? code : code.split("-")[0];
  const fields = { Title: listing.name, ShortDescription: words.short, Description: words.description, ReleaseNotes: words.news, CopyrightTrademarkInformation: listing.copyright };
  words.features.forEach((text, i) => (fields[`Feature${i + 1}`] = text));
  words.keywords.forEach((text, i) => (fields[`SearchTerm${i + 1}`] = text));
  words.captions.forEach((text, i) => {
    const file = `pictures/${picture}-${i + 1}.png`;
    if (!fs.existsSync(path.join(here, file))) throw new Error(`${file} is not in this folder`);
    fields[`DesktopScreenshot${i + 1}`] = `${root}/${file}`;
    fields[`DesktopScreenshotCaption${i + 1}`] = text;
  });
  // What an earlier version said in the same kind of field and this one does not.
  for (const [name, row] of byField) if (/^(Feature|SearchTerm)\d+$/.test(name) && !(name in fields)) row[column] = "";
  for (const [name, text] of Object.entries(fields)) {
    const row = byField.get(name);
    if (row) row[column] = text;
    else missing.add(name);
  }
  done.push(head[column]);
}
for (const row of rows) while (row.length < head.length) row.push("");
fs.writeFileSync(path.join(here, "listing.csv"), "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n");
console.log(`listing.csv: ${done.length} languages (${done.join(", ")}), ${rows.length - 1} fields as exported.`);
if (missing.size) console.log(`NOT IN THE EXPORT, so still to be typed in Partner Center: ${[...missing].join(", ")}`);
