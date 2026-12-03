import type { KitShader } from "../../../config/kitShaders.js";
import { FRAMER_IMPORTS } from "../../components/review/framerRuntime";
import { normalizeLayers } from "../shaders/shaderConfig";
import { activeLayers } from "../shaders/shaderStack";

export function sectionShaderDocument(shader: KitShader): string {
  const layers = JSON.stringify(
    activeLayers(normalizeLayers(shader.layers))
  ).replaceAll("<", "\\u003c");
  const imports = {
    ...FRAMER_IMPORTS,
    "shaders/react":
      "https://esm.sh/shaders@4.0.7/react?external=react,react-dom",
  };
  return `<!doctype html><style>*{box-sizing:border-box}html,body,#scene{margin:0;width:100%;height:100%;overflow:hidden}</style><div id="scene"></div><script type="importmap">${JSON.stringify({ imports })}</script><script type="module">import React from "react";import {createRoot} from "react-dom/client";import * as effects from "shaders/react";const layers=${layers};const draw=l=>effects[l.name]?React.createElement(effects[l.name],{...l.props,key:l.id},...(l.children||[]).map(draw)):null;createRoot(document.getElementById("scene")).render(React.createElement(effects.Shader,{style:{width:"100%",height:"100%"}},...layers.map(draw)))</script>`;
}
export function PageSectionShader({
  shader,
  opacity = 1,
}: {
  shader: KitShader;
  opacity?: number;
}) {
  return (
    <iframe
      allow="webgpu *"
      aria-hidden="true"
      className="site-section__shader"
      loading="lazy"
      sandbox="allow-scripts"
      srcDoc={sectionShaderDocument(shader)}
      style={{ opacity }}
      tabIndex={-1}
      title={shader.name}
    />
  );
}
