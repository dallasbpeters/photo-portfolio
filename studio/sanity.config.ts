import {assist} from '@sanity/assist'
import {visionTool} from '@sanity/vision'
import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {presentation} from './presentation'
import {schemaTypes} from './schemaTypes'

export default defineConfig({
  dataset: 'production',
  // Site pages are made by the site builder, one per page; not by hand.
  document: {
    newDocumentOptions: (prev) => prev.filter((item) => item.templateId !== 'sitePage'),
  },
  name: 'default',

  plugins: [structureTool(), presentation, visionTool(), assist()],

  projectId: '6bd3kvum',

  schema: {
    types: schemaTypes,
  },
  title: 'viaskai',
})
