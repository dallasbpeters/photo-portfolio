declare module "*?inline" {
  const content: string;
  export default content;
}

declare module "*?raw" {
  const content: string;
  export default content;
}

declare module "*?url" {
  const url: string;
  export default url;
}

declare module "*.woff?url" {
  const url: string;
  export default url;
}

declare module "*.woff2?url" {
  const url: string;
  export default url;
}

declare module "*.wasm?url" {
  const url: string;
  export default url;
}

declare module "*.wasm" {
  const url: string;
  export default url;
}

declare module "@fontsource/*" {
  const stylesheet: string;
  export default stylesheet;
}
