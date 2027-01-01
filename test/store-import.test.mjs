import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const store = path.resolve(import.meta.dirname, "../store");
const listing = JSON.parse(fs.readFileSync(path.join(store, "listing.json"), "utf8"));
const languages = Object.values(listing.languages);
const codes = Object.keys(listing.languages).map((code) => code === "zh-hant" ? "zh-TW" : code.toUpperCase());
const updates = { Title: () => listing.name, Description: (words) => words.description, ReleaseNotes: (words) => words.news };

// Use the real listing lengths, including the languages with fewer search terms.
// Partner Center may have newer copy than listing.json. Preserve that text verbatim.
function makeExport() {
  const rows = [["Field", "ID", "Type", "default", ...codes]];
  function add(name, value = () => "", type = "Text") {
    rows.push([name, String(rows.length), type, "", ...languages.map(value)]);
  }
  for (const field of Object.keys(updates)) add(field, () => "previous text");
  add("ShortDescription", (words) => words.short);
  for (let i = 0; i < 20; i++) add(`Feature${i + 1}`, (words) => words.features[i] ?? "");
  for (let i = 0; i < 7; i++) add(`SearchTerm${i + 1}`, (words) => words.keywords[i] ?? "");
  for (let i = 0; i < 5; i++) {
    add(`DesktopScreenshot${i + 1}`, (_, j) => `pictures/${codes[j]}-${i}.png`, "Relative path");
    add(`DesktopScreenshotCaption${i + 1}`, (words) => words.captions[i]);
  }
  add("Trailer1", undefined, "Relative path");
  add("TrailerTitle1");
  add("TrailerThumbnail1", undefined, "Relative path");
  rows.find(([name]) => name === "Feature2")[4] = 'Updated, "quoted"\r\nsecond line';
  rows.find(([name]) => name === "SearchTerm2")[5] = "neuer Suchbegriff";
  return rows;
}

function csv(rows) {
  const cell = (value) => /[,\r\n"]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
  return "\uFEFF" + rows.map((row) => row.map(cell).join(",") + "\r\n").join("");
}

function run(t, rows, ...args) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-import-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const file of ["import.mjs", "listing.json"]) fs.copyFileSync(path.join(store, file), path.join(dir, file));
  const input = path.join(dir, "export.csv");
  const output = path.join(dir, "listing.csv");
  fs.writeFileSync(input, csv(rows));
  const result = spawnSync(process.execPath, ["import.mjs", input, "--text-only", ...args], { cwd: dir, encoding: "utf8" });
  assert.ifError(result.error);
  assert.equal(fs.readFileSync(input, "utf8"), csv(rows));
  return { ...result, output };
}

for (const title of [undefined, "Alternative, reserved title"]) {
  test(`keep features, search terms and trailers with the ${title ? "alternate" : "default"} title`, (t) => {
    const rows = makeExport();
    const result = run(t, rows, ...(title ? [title] : []));
    assert.equal(result.status, 0, result.stderr);
    const expected = rows.filter(([name]) => name !== "ShortDescription" && !name.startsWith("DesktopScreenshot"));
    for (const row of expected) {
      const update = row[0] === "Title" && title ? () => title : updates[row[0]];
      if (update) row.splice(4, languages.length, ...languages.map(update));
    }
    assert.equal(fs.readFileSync(result.output, "utf8"), csv(expected));
  });
}

for (const [problem, damage, reason] of [
  ["three-row export", (rows) => rows.splice(4), /Feature/],
  ["missing later field", (rows) => rows.splice(rows.findIndex(([name]) => name === "Feature8"), 1), /Feature8/],
  ["blank search term", (rows) => { rows.find(([name]) => name === "SearchTerm6")[5] = " "; }, /SearchTerm6/],
  ["missing ID", (rows) => { rows.find(([name]) => name === "Feature3")[1] = ""; }, /Feature3/],
  ["duplicate field", (rows) => rows.push(rows[1]), /Title/],
  ["truncated row", (rows) => rows.find(([name]) => name === "SearchTerm7").pop(), /column/],
  ["absent language", (rows) => rows.forEach((row) => row.pop()), /column/],
  ["existing video", (rows) => { rows.find(([name]) => name === "Trailer1")[4] = "video.mp4"; }, /trailers/],
]) {
  test(`reject input with no output file: ${problem}`, (t) => {
    const rows = makeExport();
    damage(rows);
    const result = run(t, rows);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, reason);
    assert.equal(fs.existsSync(result.output), false);
  });
}
