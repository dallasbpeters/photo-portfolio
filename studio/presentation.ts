import {defineDocuments, defineLocations, presentationTool} from 'sanity/presentation'

/**
 * Presentation: a Site page shown live beside its fields, drafts included.
 * The page is drawn by the site itself (/sanity-preview in the app), which
 * reads the page from the builder and this document from Sanity.
 *
 * Set SANITY_STUDIO_PREVIEW_URL to preview another site (or localhost).
 */
const origin = process.env.SANITY_STUDIO_PREVIEW_URL || 'https://app.dallaspeters.com'

const pagePath = (doc?: {boardId?: string; frameId?: string} | null) =>
  doc?.boardId && doc?.frameId ? `/sanity-preview/${doc.boardId}/${doc.frameId}` : null

export const presentation = presentationTool({
  previewUrl: {
    initial: `${origin}/sanity-preview`,
    previewMode: {enable: '/api/sanity-preview?action=enable'},
  },
  resolve: {
    locations: {
      sitePage: defineLocations({
        select: {boardId: 'boardId', frameId: 'frameId', title: 'title'},
        resolve: (doc) => {
          const href = pagePath(doc)
          return {
            locations: href ? [{title: doc?.title || 'Page', href}] : [],
          }
        },
      }),
    },
    mainDocuments: defineDocuments([
      {
        route: '/sanity-preview/:boardId/:frameId',
        filter: '_type == "sitePage" && boardId == $boardId && frameId == $frameId',
      },
    ]),
  },
})
