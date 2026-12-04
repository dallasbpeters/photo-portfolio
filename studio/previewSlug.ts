/**
 * A Site page's short preview address: /sanity-preview/<slug>. The page's
 * own slug, or its title as one when it has none (the home page is "home").
 *
 * Kept free of imports so the app reads the same rule
 * (config/sanityPreviewSlug.ts re-states it; a test keeps the two equal).
 */
export const previewSlugOf = (doc?: {slug?: string; title?: string} | null): string => {
  const own = (doc?.slug ?? '').trim()
  const from = own || doc?.title || ''
  const slug = from
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
  return slug || 'page'
}
