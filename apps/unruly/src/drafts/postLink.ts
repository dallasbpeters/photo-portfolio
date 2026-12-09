/**
 * A link to a post that went out: on LinkedIn or Substack, https only.
 * Kept with the draft, and opened from Published.
 */

const POST_URL =
  /^https:\/\/(www\.)?(linkedin\.com|substack\.com|[a-z0-9-]+\.substack\.com)\/\S{1,1500}$/i;

export const isPostUrl = (value: string): boolean =>
  POST_URL.test(value.trim());
