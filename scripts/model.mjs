// Fetches the speech model of one language into models/<language>, each file checked against src/models.json.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const MODELS = JSON.parse(fs.readFileSync(new URL("../src/models.json", import.meta.url), "utf8"));
for (const lang of process.argv.slice(2)) {
  const dir = new URL(`../models/${lang}/`, import.meta.url);
  fs.mkdirSync(dir, { recursive: true });
  await Promise.all(
    MODELS.languages[lang].files.map(async ({ name, sha256 }) => {
      const target = new URL(name, dir);
      const right = (bytes) => createHash("sha256").update(bytes).digest("hex") === sha256;
      if (fs.existsSync(target) && right(fs.readFileSync(target))) return;
      const response = await fetch(`${MODELS.source.replace("<language>", lang)}/${name}`);
      if (!response.ok) throw new Error(`${lang}/${name}: ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!right(bytes)) throw new Error(`${lang}/${name} is not the file this app was tested with`);
      fs.writeFileSync(target, bytes);
      console.log(path.join(lang, name), bytes.length);
    }),
  );
}
