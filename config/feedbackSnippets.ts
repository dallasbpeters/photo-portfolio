/**
 * The code the admin copies to put the feedback widget on a website: a
 * script tag for any site, or a Framer code component (Comments page,
 * Websites tab). `site` is this site's own address, where the script lives.
 */

export const widgetScriptUrl = (site: string): string =>
  `${site}/modules/feedback/feedback.js`;

export const scriptSnippet = (site: string, key: string): string =>
  `<script src="${widgetScriptUrl(site)}" data-key="${key}" async></script>`;

/**
 * A Framer code component: paste it into a new code file in the Framer
 * project and put it on the pages (or a shared component every page has).
 * The first time it loads on the Framer site, the site adds that address
 * to the project's list by itself (api/_lib/feedbackProjects.ts).
 */
export const framerComponent = (site: string, key: string): string =>
  `import { useEffect } from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

const SCRIPT = "${widgetScriptUrl(site)}"

/**
 * Client feedback: the feedback button for this site. Put it on every page,
 * or on a shared component they all have. It adds this site's address to
 * the feedback project by itself the first time it loads.
 *
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerIntrinsicWidth 160
 * @framerIntrinsicHeight 40
 */
export default function ClientFeedback(props) {
    const { projectKey } = props
    const onCanvas = RenderTarget.current() === RenderTarget.canvas

    useEffect(() => {
        if (onCanvas || typeof window === "undefined" || !projectKey) return
        const w = window as any
        if (w.DPFeedback) {
            w.DPFeedback.init({ key: projectKey })
        } else if (!document.querySelector('script[src="' + SCRIPT + '"]')) {
            const script = document.createElement("script")
            script.src = SCRIPT
            script.async = true
            script.dataset.key = projectKey
            document.body.appendChild(script)
        }
        return () => w.DPFeedback?.destroy()
    }, [projectKey, onCanvas])

    if (!onCanvas) return null
    return (
        <div
            style={{
                ...props.style,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "8px 14px",
                borderRadius: 999,
                border: "1px dashed rgba(127,127,127,0.6)",
                font: "600 13px/1 system-ui, sans-serif",
                color: "rgba(127,127,127,1)",
                whiteSpace: "nowrap",
            }}
        >
            Client feedback
        </div>
    )
}

addPropertyControls(ClientFeedback, {
    projectKey: {
        type: ControlType.String,
        title: "Project key",
        defaultValue: "${key}",
    },
})
`;
