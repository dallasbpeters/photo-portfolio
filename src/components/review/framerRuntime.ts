import { validFontSheet } from "../../../config/sectionFont.js";
import sectionCss from "../../boards/pages/PageSectionsView.css?inline";
import cardCss from "./stageCard.css?inline";
import { observeStageMenuSheets } from "./stageMenuSheets";

/**
 * Where a Framer module's imports come from. Framer components import React
 * and Framer's runtime by name, so the frame maps those names to copies on
 * a CDN; unframer is the community build of Framer's runtime for use outside
 * Framer.
 */
export const FRAMER_IMPORTS = {
  framer: "https://esm.sh/unframer@4.2.1?external=react,react-dom",
  "framer-motion":
    "https://esm.sh/framer-motion@12.34.2?external=react,react-dom",
  react: "https://esm.sh/react@19.2.0",
  "react-dom": "https://esm.sh/react-dom@19.2.0?external=react",
  "react-dom/client":
    "https://esm.sh/react-dom@19.2.0/client?external=react,react-dom",
  "react/jsx-dev-runtime":
    "https://esm.sh/react@19.2.0/jsx-dev-runtime?external=react",
  "react/jsx-runtime": "https://esm.sh/react@19.2.0/jsx-runtime?external=react",
};

export const FRAMER_CONTROLS_MESSAGE = "framer-controls";

/** Shared by the isolated layer and the isolated, rendered page. */
export const FRAMER_MOUNT = `async function mountFramer(root,data,standalone,active) {
const pick = (c, depth=0) => {
  if (!c || depth > 12) return undefined;
  const {type,title,defaultValue,options,optionTitles,min,max,step,maxCount} = c;
  return {type,title,defaultValue,options,optionTitles,min,max,step,maxCount,
    control: c.control && pick(c.control,depth+1),
    controls: c.controls && Object.fromEntries(Object.entries(c.controls).map(([k,v])=>[k,pick(v,depth+1)]))};
};
let stage = "Loading React";
const report = (status, details = {}) => standalone && parent.postMessage({type:"${FRAMER_CONTROLS_MESSAGE}",url:data.url,status,...details}, "*");
const fail = (error) => {
  const message = stage + ": " + (error?.message || String(error));
  root.textContent = message;
  root.className = "framer-error";
  report("failed", {message});
};
try {
  const [React, {createRoot}] = await Promise.all([import("react"), import("react-dom/client")]);
  stage = "Loading component module";
  const mod = await import(data.url);
  stage = "Reading component exports";
  const Component = mod.default ?? Object.values(mod).find(v => typeof v === "function");
  if (!Component) throw new Error("No React component was exported.");
  const controls = Component.propertyControls ?? {};
  const plain = {};

  for (const [key, c] of Object.entries(controls)) {
    if (c && typeof c.type === "string") {
      plain[key] = pick(c);
      plain[key].defaultValue ??= Component.defaultProps?.[key];
    }
  }
  const linkControls = plain.links?.control?.controls;
  if(data.stageMenu && linkControls){
    const fields={
      sectionTitle:{type:"string",title:"Title"},
      sectionText:{type:"multilinestring",title:"Body"},
      sectionImage:{type:"image",title:"Card image"},
      sectionShader:{type:"cardshader",title:"Card shader"},
      sectionSlot:{type:"cardslot",title:"Card slot"},
      sectionShaderOpacity:{type:"number",title:"Shader opacity (%)",min:0,max:100,defaultValue:100},
      sectionInk:{type:"color",title:"Text color",defaultValue:"#faf9f6"},
      sectionTitleFont:{type:"font",title:"Title font"},
      sectionBodyFont:{type:"font",title:"Body font"},
      sectionCtaLabel:{type:"string",title:"Button text"},
      sectionCtaUrl:{type:"link",title:"Button link"}
    };
    plain.links.control.controls={...linkControls,...fields};
    plain.frontCard={type:"object",title:"Opening card",controls:fields};
  }
  if(data.stageMenu && !document.querySelector("style[data-stage-card-style]")){
    const css=document.createElement("style");css.dataset.stageCardStyle="";css.textContent=${JSON.stringify([sectionCss, cardCss].join("\n"))};document.head.append(css);
  }
  const drawSheetImages = ${observeStageMenuSheets.toString()};
  const slots = new Map();
  const validFontSheet = ${validFontSheet.toString()};
  function resolve(c, value) {
    if (value == null || !c) return value;
    const type = c.type.toLowerCase();
    if (type === "font" && typeof value === "object") {
      const {fontStylesheet,...font}=value;
      if(validFontSheet(fontStylesheet) && !Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(link=>link.href===fontStylesheet)){
        const link=document.createElement("link");link.rel="stylesheet";link.href=fontStylesheet;document.head.append(link);
      }
      return font;
    }
    if (type === "array" && Array.isArray(value)) return value.map(v => resolve(c.control,v));
    if (type === "object" && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,resolve(c.controls?.[k],v)]));
    if (type === "responsiveimage" && typeof value === "string") return {src:value,alt:""};
    if (type === "eventhandler") return () => {
      if (typeof value === "string" && (value.startsWith("https://") || value.startsWith("http://"))) window.open(value, "_blank","noopener,noreferrer");
    };
    if (type === "componentinstance" && typeof value === "string") {
      let url;
      try { url = new URL(value); } catch { return null; }
      if (url.protocol !== "https:" || !(url.hostname === "framer.com" && url.pathname.startsWith("/m/") || url.hostname === "framerusercontent.com")) return null;
      if (!slots.has(value)) slots.set(value, React.lazy(()=>import(value)));
      return React.createElement(React.Suspense,{fallback:null},React.createElement(slots.get(value)));
    }
    return value;
  }
  function resolveProps(values) {
    const props = {...values};
    for (const [key,c] of Object.entries(controls)) {
      const v = values[key];
      if (v !== undefined) props[key] = resolve(c,v);
      else if (c.defaultValue !== undefined) props[key] = c.defaultValue;
    }
    return props;
  }
  stage = "Rendering component";
  function Mounted() {
    const [payload,setPayload]=React.useState(data);
    const {props:values,cards}=payload;
    React.useEffect(() => {
      const update = (event) => {
        if (standalone && event.source === parent && event.data?.type === "framer-props" && event.data.url === data.url) setPayload(event.data);
      };
      window.addEventListener("message", update);
      report("ready", {controls:JSON.parse(JSON.stringify(data.stageMenu ? {frontCard:plain.frontCard,...plain}:plain, (k,v)=>v && typeof v === "object" && v.$$typeof ? undefined : v))});
      return () => window.removeEventListener("message", update);
    }, []);
    React.useLayoutEffect(() => data.stageMenu ? drawSheetImages(root, values.links, values.sections?.preview !== false,cards) : undefined, [values.links,values.sections?.preview,cards]);
    const props = resolveProps(values);
    return React.createElement(Component, {...props,style:{width:"100%",height:standalone && !data.stageMenu ? "100%" : "auto"}});
  }
  if (!active()) return;
  const app = createRoot(root, {onUncaughtError:fail});
  app.render(React.createElement(Mounted));
  return () => app.unmount();
} catch (error) {
  if (active()) fail(error);
}
}`;
