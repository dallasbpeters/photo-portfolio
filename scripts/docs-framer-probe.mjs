import { pathToFileURL } from "node:url"; import { readModules, readProject } from "./docs-framer-read.mjs"; import {readFileSync} from "node:fs";
const { connect } = await import(pathToFileURL(process.env.FRAMER_API_MODULE).href);
const m=JSON.parse(readFileSync(new URL("./docs-framer.json",import.meta.url))); const f=await connect(m.project,process.env.FRAMER_API_KEY);
try{ const t=Date.now(); const p=await readProject(f); console.log("colors",p.tokens.length,JSON.stringify(p.tokens.slice(0,3))); console.log("texts",JSON.stringify(p.textNames).slice(0,400)); console.log("pages",JSON.stringify(p.pages));
for(const c of p.collections)console.log(c.id,c.name,c.items.length,c.fields.map(x=>x.id+":"+x.name+":"+x.type).join(" | "),"ITEM",c.items[0]?.id,c.items[0]?.slug);
const c0=(await f.getCollections())[0]; const it=(await c0.getItems())[0]; console.log(Object.entries(it.fieldData).map(([k,v])=>k+":"+v.type+":"+JSON.stringify(v.value)?.slice(0,60)).join(" | "));
const nodes=await f.getNodesWithType("ComponentNode"); const comps=nodes.map(n=>({id:n.id,name:n.name??n.componentName,insertURL:n.insertURL})); console.log(JSON.stringify(comps.slice(0,2)));
const r=await readModules(comps); console.log("mods",r.canvas.size,[...r.failed],Object.keys(r.modules).length,Object.values(r.modules).reduce((a,s)=>a+s.length,0)); console.log([...r.canvas.keys()].join(" ")); console.log(Object.keys(r.modules).map(u=>u.split("/").pop()).join(" ")); console.log(Date.now()-t,"ms");
}finally{await f.disconnect()}
