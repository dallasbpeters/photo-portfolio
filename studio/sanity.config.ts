import { assist } from "@sanity/assist";
import { visionTool } from "@sanity/vision";
import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { schemaTypes } from "./schemaTypes";

export default defineConfig({
  dataset: "production",
  name: "default",

  plugins: [structureTool(), visionTool(), assist()],

  projectId: "6bd3kvum",

  schema: {
    types: schemaTypes,
  },
  title: "viaskai",
});
