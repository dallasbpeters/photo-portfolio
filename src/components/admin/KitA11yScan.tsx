import type { Dispatch, SetStateAction } from "react";
import { useState } from "react";
import { toast } from "sonner";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import type { ConceptIconSvg } from "../../../config/conceptIcon.js";
import type { ConceptStyle } from "../../../config/conceptStyle.js";
import { type ContrastFix, planContrastFixes } from "../../lib/contrastFix";
import { Button } from "../ui/button";
import type { A11yResult, A11yViolation } from "./componentA11yScan";
import { fixStyles, scanStyles } from "./kitA11yFix";
import "./KitA11yScan.css";

/**
 * The kit's accessibility check: every component style scanned in this
 * browser against WCAG 2.2 AA, as the docs scan it, with a fix for text
 * that is too faint. A fix moves one color the least it can — to a palette
 * color when one is about as close — and the components are scanned again,
 * so what the list says is what the docs will say.
 *
 * Other failures (a missing name, a role) are listed with axe's page on how
 * to fix them: they are about the markup, not a color a kit can change.
 */

type Look = ConceptStyle["look"];

/** Each failing contrast measurement on a style, fixed in turn. */
const planFor = (
  style: ConceptStyle,
  violations: A11yViolation[],
  palette: BrandKitDoc["palette"]
) =>
  planContrastFixes(
    style.look,
    violations.flatMap((v) => v.contrast),
    palette
  );

type Plan = ReturnType<typeof planFor>;

const loadIcons = async () => {
  const { ICON_COMPONENTS } = await import("../../cms/iconMap");
  return (name: string) =>
    ICON_COMPONENTS[name] as unknown as ConceptIconSvg | undefined;
};

function Swatch({ bg, fg }: { bg: string; fg: string }) {
  return (
    <span
      aria-hidden="true"
      className="kit-a11y__swatch"
      style={{ background: bg, color: fg }}
    >
      Aa
    </span>
  );
}

function FixLine({ fix }: { fix: ContrastFix<Look> }) {
  const what = fix.part === "text" ? "Text" : "Ground";
  const to = fix.to.palette ? `${fix.to.palette.name} (palette)` : fix.to.hex;
  return (
    <li className="kit-a11y__fix">
      {what} {fix.from}
      <span aria-hidden="true"> → </span>
      <span className="sr-only"> becomes </span>
      {to}
    </li>
  );
}

function ViolationLine({ violation }: { violation: A11yViolation }) {
  const [first] = violation.contrast;
  return (
    <li className="kit-a11y__violation">
      <span className="kit-a11y__rule">
        {violation.help}
        <span className="kit-a11y__impact"> · {violation.impact}</span>
      </span>
      {first ? (
        <span className="kit-a11y__measure">
          <Swatch bg={first.background} fg={first.foreground} />
          {first.ratio.toFixed(2)} : 1, needs{" "}
          {first.expected.replace(":", " : ")}
        </span>
      ) : (
        <a
          className="kit-a11y__link"
          href={violation.helpUrl}
          rel="noopener noreferrer"
          target="_blank"
        >
          How to fix
        </a>
      )}
    </li>
  );
}

function ResultItem({
  busy,
  onFix,
  plan,
  result,
}: {
  busy: boolean;
  onFix: () => void;
  plan: Plan | undefined;
  result: A11yResult;
}) {
  const fixable = (plan?.fixes.length ?? 0) > 0;
  return (
    <li className="kit-a11y__item">
      <div className="kit-a11y__head">
        <span className="kit-a11y__name">{result.name}</span>
        {fixable ? (
          <Button
            disabled={busy}
            onClick={onFix}
            size="xs"
            type="button"
            variant="outline"
          >
            Fix
          </Button>
        ) : null}
      </div>
      <ul className="kit-a11y__violations">
        {result.violations.map((violation) => (
          <ViolationLine key={violation.id} violation={violation} />
        ))}
      </ul>
      {fixable ? (
        <ul className="kit-a11y__fixes">
          {plan?.fixes.map((fix) => (
            <FixLine fix={fix} key={`${fix.part}:${fix.from}`} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function KitA11yScan({
  doc,
  effective,
  setDoc,
}: {
  doc: BrandKitDoc;
  /** The kit as it resolves: its palette and type. */
  effective: BrandKitDoc;
  setDoc: Dispatch<SetStateAction<BrandKitDoc>>;
}) {
  const [results, setResults] = useState<A11yResult[] | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const styles = doc.componentStyles;
  const { palette } = effective;

  const scan = async () => {
    setProgress(`Scanning 0 of ${styles.length}…`);
    try {
      setResults(
        await scanStyles(styles, effective, await loadIcons(), (done) =>
          setProgress(`Scanning ${done} of ${styles.length}…`)
        )
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't scan the kit");
    } finally {
      setProgress(null);
    }
  };

  const failing = (results ?? []).filter((r) => r.violations.length > 0);
  const plans = new Map(
    failing.flatMap((result) => {
      const style = styles.find((s) => s.id === result.id);
      return style
        ? [[result.id, planFor(style, result.violations, palette)] as const]
        : [];
    })
  );
  const fixable = [...plans].filter(([, plan]) => plan.fixes.length > 0);

  // Fixed, scanned again and fixed again until it passes, then saved once.
  const apply = async (ids: string[]) => {
    if (!results) {
      return;
    }
    setProgress("Fixing…");
    try {
      const fixed = await fixStyles(
        styles,
        results,
        ids,
        effective,
        await loadIcons(),
        (round) => setProgress(`Fixing, round ${round}…`)
      );
      const looks = new Map(fixed.styles.map((s) => [s.id, s.look]));
      setDoc((d) => ({
        ...d,
        componentStyles: d.componentStyles.map((s) =>
          ids.includes(s.id) && looks.has(s.id)
            ? { ...s, look: looks.get(s.id) as Look }
            : s
        ),
      }));
      setResults(fixed.results);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't fix the kit");
    } finally {
      setProgress(null);
    }
  };

  if (styles.length === 0) {
    return (
      <p className="brand-kit__hint">
        This brand has no component styles of its own. Scan the brand it takes
        them from, or choose Make them this brand's under Components.
      </p>
    );
  }

  const busy = progress !== null;
  const passing = results ? results.length - failing.length : 0;
  return (
    <div className="kit-a11y">
      <p className="brand-kit__hint">
        Checks every component against WCAG 2.2 AA, as the docs do. Fix moves a
        color the least it can, to a palette color when one is about as close.
      </p>
      <div className="kit-a11y__bar">
        <span aria-live="polite" className="kit-a11y__status">
          {progress ??
            (results
              ? `${passing} of ${results.length} components pass.`
              : "Not scanned yet.")}
        </span>
        {fixable.length > 0 ? (
          <Button
            disabled={busy}
            onClick={() => void apply(fixable.map(([id]) => id))}
            size="sm"
            type="button"
            variant="outline"
          >
            Fix all ({fixable.length})
          </Button>
        ) : null}
        <Button
          disabled={busy}
          onClick={() => void scan()}
          size="sm"
          type="button"
          variant="default"
        >
          {results ? "Scan again" : "Scan components"}
        </Button>
      </div>
      {failing.length > 0 ? (
        <ul className="kit-a11y__list">
          {failing.map((result) => (
            <ResultItem
              busy={busy}
              key={result.id}
              onFix={() => void apply([result.id])}
              plan={plans.get(result.id)}
              result={result}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}
