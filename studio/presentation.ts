import {defineDocuments, defineLocations, presentationTool} from 'sanity/presentation'
import {previewSlugOf} from './previewSlug'

/**
 * Presentation: a Site page shown live beside its fields, drafts included.
 * The page is drawn by the site itself (/sanity-preview in the app), which
 * reads the page from the builder and this document from Sanity.
 *
 * Set SANITY_STUDIO_PREVIEW_URL to preview another site (or localhost).
 */
const origin = process.env.SANITY_STUDIO_PREVIEW_URL || 'https://app.dallaspeters.com'

/** A page's short address: /sanity-preview/about, not two long ids. */
const pagePath = (doc?: {boardId?: string; frameId?: string; slug?: string; title?: string} | null) =>
  doc?.boardId && doc?.frameId ? `/sanity-preview/${previewSlugOf(doc)}` : null

export const presentation = presentationTool({
  previewUrl: {
    // Opens on the site's home page rather than an empty frame.
    initial: `${origin}/sanity-preview/home`,
    previewMode: {enable: '/api/sanity-preview?action=enable'},
  },
  resolve: {
    locations: {
      sitePage: defineLocations({
        select: {boardId: 'boardId', frameId: 'frameId', slug: 'slug', title: 'title'},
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
        route: '/sanity-preview/home',
        filter: '_type == "sitePage" && (slug == "home" || home == true)',
      },
      {
        // A page with no slug of its own goes by its title; this finds the
        // ones whose title is one word, the server resolves the rest.
        route: '/sanity-preview/:slug',
        filter: '_type == "sitePage" && (slug == $slug || (slug == "" && lower(title) == $slug))',
      },
      {
        route: '/sanity-preview/:boardId/:frameId',
        filter: '_type == "sitePage" && boardId == $boardId && frameId == $frameId',
      },
    ]),
  },
})
