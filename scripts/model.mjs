// Fetches speech models by their name in src/models.json into models/<name>, each file checked against it.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const MODELS = JSON.parse(fs.readFileSync(new URL("../src/models.json", import.meta.url), "utf8"));
for (const key of process.argv.slice(2)) {
  const { source, files } = MODELS.models[key];
  const dir = new URL(`../models/${key}/`, import.meta.url);
  fs.mkdirSync(dir, { recursive: true });
  await Promise.all(
    files.map(async ({ name, sha256 }) => {
      const target = new URL(name, dir);
      const right = (bytes) => createHash("sha256").update(bytes).digest("hex") === sha256;
      if (fs.existsSync(target) && right(fs.readFileSync(target))) return;
      const response = await fetch(`${source}/${name}`);
      if (!response.ok) throw new Error(`${key}/${name}: ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!right(bytes)) throw new Error(`${key}/${name} is not the file this app was tested with`);
      fs.writeFileSync(target, bytes);
      console.log(path.join(key, name), bytes.length);
    }),
  );
}
