import type { VariantInteraction } from "../../../config/componentMotion";

export interface CanvasVariantProgram {
  initial: string;
  interactions: (VariantInteraction & { curve?: string })[];
}

interface DrawnPose {
  opacity: number;
  transform: string;
}

/** Also embedded verbatim in the standalone site document. */
export function startCanvasVariants(host: HTMLElement) {
  const program: CanvasVariantProgram = JSON.parse(
    host.dataset.motionVariants ?? "{}"
  );
  const layers = Array.from(
    host.querySelectorAll<HTMLElement>(":scope > [data-motion-poses]")
  ).map((el) => ({
    el,
    poses: JSON.parse(el.dataset.motionPoses ?? "{}") as Record<
      string,
      DrawnPose
    >,
  }));
  const buttons = Array.from(
    host.querySelectorAll<HTMLButtonElement>("[data-motion-source]")
  );
  const previous = host.dataset.activeVariant;
  let state =
    previous &&
    program.interactions.some(
      (rule) => rule.from === previous || rule.to === previous
    )
      ? previous
      : program.initial;
  const draw = () => {
    host.dataset.activeVariant = state;
    for (const { el, poses } of layers) {
      const pose = poses[state];
      if (!pose) {
        continue;
      }
      el.style.transform = pose.transform;
      el.style.opacity = String(pose.opacity);
      el.inert = pose.opacity === 0;
    }
    for (const button of buttons) {
      button.hidden = !program.interactions.some(
        (rule) =>
          rule.from === state &&
          (rule.source ?? "") === button.dataset.motionSource
      );
    }
  };
  let pending: number | undefined;
  const click = (event: MouseEvent) => {
    const target =
      event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>("[data-motion-source]")
        : null;
    if (!target || target.hidden || !buttons.includes(target)) {
      return;
    }
    const next = program.interactions.find(
      (rule) =>
        rule.from === state &&
        (rule.source ?? "") === target.dataset.motionSource
    );
    if (!next) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    window.clearTimeout(pending);
    const move = () => {
      const focused = host.ownerDocument.activeElement === target;
      const duration = window.matchMedia("(prefers-reduced-motion: reduce)")
        .matches
        ? 0
        : (next.duration ?? 0);
      for (const { el } of layers) {
        el.style.transitionProperty = "transform, opacity";
        el.style.transitionDuration = `${duration}ms`;
        el.style.transitionTimingFunction = next.curve ?? "ease-in-out";
      }
      state = next.to;
      draw();
      if (focused && (target.hidden || target.closest("[inert]"))) {
        buttons
          .find((b) => !(b.hidden || b.closest("[inert]")))
          ?.focus({ preventScroll: true });
      }
    };
    if (next.delay) {
      pending = window.setTimeout(move, next.delay);
    } else {
      move();
    }
  };
  draw();
  host.addEventListener("click", click);
  return () => {
    window.clearTimeout(pending);
    host.removeEventListener("click", click);
  };
}
