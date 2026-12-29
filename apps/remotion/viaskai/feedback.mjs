/**
 * The client feedback widget from dallaspeters.com (Comments → Websites,
 * project "Viaskai Films"). The Next pages load it from the root layout; the
 * studio at /studio/index.html is Remotion's own static page, so
 * scripts/copy-studio-bundle.mjs writes the same tag into it.
 */
export const FEEDBACK_SCRIPT =
  "https://www.dallaspeters.com/modules/feedback/feedback.js";
export const FEEDBACK_KEY = "fb_0j6creh80qd6i13skmvjrvik";

export const feedbackTag = () =>
  `<script src="${FEEDBACK_SCRIPT}" data-key="${FEEDBACK_KEY}" async></script>`;
