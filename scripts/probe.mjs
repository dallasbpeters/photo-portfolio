import { connect } from "/tmp/framer-sync/node_modules/framer-api/dist/index.js";
import sharp from "/tmp/framer-sync/node_modules/sharp/lib/index.js";
const framer = await connect("ra5wqRTtjS5T18Rl6IFS", process.env.FRAMER_API_KEY);
const ids = "bAal6KvOg Ul89oH9Ud s4uwQc61s v5W2cFHWA lmEH4iPjU w1Cb1WLhY HN4bgy4S7 Mt_QLAeaI MgLDSApvv ip5oiSCAf rN7SAuJF0".split(" ");
const r = (x) => (x ? [x.x, x.y, x.width, x.height].map(Math.round).join(",") : "null");
const t0 = Date.now();
const say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1), ...a);
const chain = async (id) => {
  let n = await framer.getNode(id); const out = [];
  while (n) { const p = await n.getParent(); out.push(`${n.id}(${n.isBreakpoint ? "BP" : (n.__class ?? n.constructor.name)}) ${r(await n.getRect().catch(() => null))}`); if (n.isBreakpoint) { out.push("page " + p?.id + " " + p?.path); break; } n = p; }
  return out;
};
const limited = (p, ms = 40000) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error("late")), ms))]);
for (const id of ids) {
  try {
    say(id, "BEFORE", (await chain(id)).join(" < "));
    const n = await framer.getNode(id);
    let h = n; while (!h.isBreakpoint) { const p = await h.getParent(); if (!p) break; h = p; }
    const page = await h.getParent();
    const s = await limited(framer.screenshot(id, { format: "png" }));
    const m = await sharp(s.data).metadata();
    say(id, "SHOT", m.width, m.height);
    say(id, "AFTER", (await chain(id)).join(" < "));
    if (page?.path) say(id, "AGENT", r(await limited(framer.agent.getRect({ id }, { pagePath: page.path }))), "host", r(await limited(framer.agent.getRect({ id: h.id }, { pagePath: page.path }))));
  } catch (e) { say(id, "ERR", e.message); }
}
process.exit(0);
