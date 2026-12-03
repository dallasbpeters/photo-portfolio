import {assist} from '@sanity/assist'
import {visionTool} from '@sanity/vision'
import {createElement} from 'react'
import {defineConfig} from 'sanity'
import {customColorPicker} from 'sanity-plugin-color-input'
import {structureTool} from 'sanity/structure'
import {presentation} from './presentation'
import {CompactColorInput, isColorField} from './schemaTypes/CompactColorInput'
import {schemaTypes} from './schemaTypes'

export default defineConfig({
  dataset: 'production',
  // Site pages are made by the site builder, one per page; not by hand.
  document: {
    newDocumentOptions: (prev) => prev.filter((item) => item.templateId !== 'sitePage'),
  },
  name: 'default',

  plugins: [
    structureTool(),
    presentation,
    visionTool(),
    assist(),
    /* The `color` field type, as in austin-leads-platform. Swatches are the
     * viaskai palette; colors save a hex and an alpha, which the site builder
     * reads back as CSS (config/sanityColor.ts in the app). */
    customColorPicker({
      colors: [
        '#020402', // Ink
        '#0d23bd', // Viaskai blue
        '#006733', // Green
        '#2c312b', // Deep slate
        '#636861', // Muted
        '#f1eee7', // Paper
        '#faf9f6', // Light paper
        '#ffffff',
        '#000000',
      ],
      enableAlpha: true,
      disableCopyValues: true,
    }),
  ],
  form: {
    // Every color field starts closed, showing just its swatch.
    components: {
      input: (props) =>
        isColorField(props) ? createElement(CompactColorInput, props) : props.renderDefault(props),
    },
  },

  projectId: '6bd3kvum',

  schema: {
    types: schemaTypes,
  },
  title: 'viaskai',
})
