// Fills Partner Center's own export of the app's Store listings with everything in listing.json, for all languages at
// once, so nobody types them into a form per language (Microsoft: "Import and export store listings for MSIX apps").
//
//   1. Partner Center, the app's overview page: Export listing, save the .csv anywhere.
//   2. node import.mjs <that .csv>      writes listing.csv into this folder, beside pictures/.
//   3. Partner Center: Import listings, Import folder, choose this folder. It must hold no other .csv.
//
// Partner Center matches rows by Field and ID, so both are kept as exported; a language it does not have yet gets a
// column of its own. Nothing is guessed: a field of ours that the export lacks is named at the end.
// For updates to existing translations use: node import.mjs <export.csv> --text-only [reserved title]
// Only Title, Description and ReleaseNotes change. Keep repeated fields from the complete export.
// The Jan 1 import without Feature and SearchTerm rows erased both lists in all 24 languages.
// Import listing.csv alone for text edits. Export again and compare before submitting.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const [from, mode, reservedName] = process.argv.slice(2);
if (!from) throw new Error("Usage: node import.mjs <the .csv exported from Partner Center>");
if (mode && mode !== "--text-only") throw new Error("Unknown import mode");
const textOnly = mode === "--text-only";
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
  if (quoted) throw new Error("Unterminated quoted field. Export the complete listing again.");
  return rows.filter((row) => row.some(Boolean));
}
const cell = (text) => (/[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);

const rows = parse(fs.readFileSync(from, "utf8").replace(/^\uFEFF/, ""));
const head = rows[0];
if (head?.[0] !== "Field") throw new Error("Expected a Partner Center listing export starting with Field.");
const updateFields = new Set(["Title", "Description", "ReleaseNotes"]);
const carryOver = (field) => /^(?:Feature\d+$|SearchTerm\d+$|Trailer)/i.test(field);
const byField = new Map();
for (const row of rows.slice(1)) {
  const field = row[0];
  if (updateFields.has(field) || carryOver(field)) {
    if (byField.has(field)) throw new Error(`Duplicate exported field: ${field}`);
    if (!row[1]?.trim()) throw new Error(`Missing exported ID for ${field}`);
    if (textOnly && row.length !== head.length) throw new Error(`Incorrect column count for ${field}`);
  }
  byField.set(field, row);
}

/** The column of a language: as exported, by its language alone ("de" for "de-de"), or a new one. */
function columnOf(code) {
  const lower = head.map((name) => name.toLowerCase());
  const same = lower.indexOf(code);
  if (same > 2) return same;
  const alone = code === "zh-hant" ? ["zh-tw"] : [code.split("-")[0]];
  const near = lower.findIndex((name, i) => i > 2 && alone.includes(name));
  if (near > 2) return near;
  if (textOnly) throw new Error(`No existing column for ${code}. Check the export before updating text.`);
  head.push(code);
  return head.length - 1;
}

const root = path.basename(here), missing = new Set(), done = [];
if (textOnly) {
  for (const field of updateFields) {
    if (!byField.has(field)) throw new Error(`Missing exported field: ${field}`);
  }
  // Microsoft requires all trailer rows to stay together. This app has no trailers.
  if (rows.some(([field, , , ...cells]) => /^Trailer/i.test(field) && cells.some(Boolean))) {
    throw new Error("This listing now contains trailers. Keep their rows together in Partner Center.");
  }
}
for (const [code, words] of Object.entries(listing.languages)) {
  const column = columnOf(code);
  // The number of search terms varies by language. Require each expected entry
  // but keep the actual exported values, even if someone edited them in the Store.
  const repeated = {};
  for (const [prefix, values] of [["Feature", words.features], ["SearchTerm", words.keywords]]) {
    values.forEach((value, i) => {
      const field = prefix + (i + 1);
      const row = byField.get(field);
      if (!row || (textOnly && !row[column]?.trim())) {
        throw new Error(`Missing ${field} for ${code}. Use the original complete export.`);
      }
      repeated[field] = value;
    });
  }
  if (textOnly) {
    byField.get("Title")[column] = reservedName || listing.name;
    byField.get("Description")[column] = words.description;
    byField.get("ReleaseNotes")[column] = words.news;
    done.push(head[column]);
    continue;
  }
  const picture = code === "zh-hant" ? code : code.split("-")[0];
  const fields = { Title: listing.name, ShortDescription: words.short, Description: words.description, ReleaseNotes: words.news, CopyrightTrademarkInformation: listing.copyright, ...repeated };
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
const output = textOnly ? rows.filter((row) => row === head || updateFields.has(row[0]) || carryOver(row[0])) : rows;
for (const row of output) while (row.length < head.length) row.push("");
const destination = path.join(here, "listing.csv");
if (path.resolve(from) === destination) throw new Error("Keep the original export separate from listing.csv");
fs.writeFileSync(destination, "\uFEFF" + output.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n");
console.log(`listing.csv: ${done.length} languages (${done.join(", ")}), ${output.length - 1} fields as exported.`);
if (missing.size) console.log(`NOT IN THE EXPORT, so still to be typed in Partner Center: ${[...missing].join(", ")}`);
