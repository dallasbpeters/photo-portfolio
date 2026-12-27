import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const { connect } = await import(pathToFileURL(process.env.FRAMER_API_MODULE).href);
const m = JSON.parse(readFileSync(new URL("./docs-framer.json", import.meta.url)));
const f = await connect(m.project, process.env.FRAMER_API_KEY);
try {
  for (const c of await f.getCollections()) {
    if (!["Features", "Category"].includes(c.name)) continue;
    const refs = (await c.getFields()).filter(({ type }) => /reference/i.test(type));
    console.log(c.name, c.id, refs.map((r) => `${r.name}:${r.type}:${r.id}:${r.collectionId}`).join(" | "));
    for (const i of await c.getItems()) console.log(i.id, i.nodeId, i.slug, i.draft, JSON.stringify(refs.map((r) => i.fieldData[r.id])));
  }
} finally {
  await f.disconnect();
}
