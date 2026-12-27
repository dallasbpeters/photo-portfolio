import { Palette, RotateCcw, Save, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { BoardFontPicker } from "../../boards/BoardFontPicker";
import { paletteSwatches } from "../../boards/brand/ActiveBrand";
import {
  defaultSiteSettings,
  type ResolvedSiteSettings,
} from "../../config/siteSettings";
import { contrastRatio, TEXT_SCALE } from "../../config/theme";
import { useBrandKits } from "../../hooks/useBrandKits";
import posthog from "../../lib/posthog";
import { authStorage, settingsApi } from "../../services/portfolioService";
import { siteConfig } from "../../site";
import { useSiteSettings } from "../../theme/SiteSettingsProvider";
import { applyTextScale, previewThemeFonts } from "../../theme/themeFonts";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { OklchPicker } from "../ui/OklchPicker";
import { PinColorFields } from "./PinColorFields";
import { SiteKitField } from "./SiteKitField";

const labelClass = "text-sm uppercase tracking-widest text-white/90";
const _inputClass =
  "min-h-11 text-base bg-black/40 border-white/10 focus:border-white/40 transition-colors";

/** WCAG AA for normal-size body text. */
const AA_NORMAL = 4.5;

type ThemeColorKey = "background" | "foreground" | "accent";

const COLOR_FIELDS: { key: ThemeColorKey; label: string }[] = [
  { key: "background", label: "Background" },
  { key: "foreground", label: "Text" },
  { key: "accent", label: "Accent" },
];

type TextFieldKey =
  | "name"
  | "shortName"
  | "heroTitle"
  | "ownerName"
  | "tagline"
  | "instagramUrl"
  | "instagramHandle";

const TEXT_FIELDS: {
  key: TextFieldKey;
  label: string;
  hint?: string;
  type?: string;
}[] = [
  { hint: "Browser tab and install prompt", key: "name", label: "Site name" },
  {
    hint: "Admin header and app launcher",
    key: "shortName",
    label: "Short name",
  },
  { hint: "Top-left of the gallery", key: "heroTitle", label: "Hero wordmark" },
  { hint: "Footer and copyright line", key: "ownerName", label: "Owner name" },
  { hint: "Line under the footer wordmark", key: "tagline", label: "Tagline" },
  {
    hint: "Full https:// link",
    key: "instagramUrl",
    label: "Instagram URL",
    type: "url",
  },
  {
    hint: "Display only, e.g. @yourname",
    key: "instagramHandle",
    label: "Instagram handle",
  },
];

/**
 * Edits the content and theme stored in site_settings.
 *
 * Only the presentation layer is editable here. Canonical domain, CORS origins
 * and the email From address stay in config/sites.ts, so this panel cannot
 * widen CORS, repoint password-reset links, or break transactional email.
 */
export function SiteSettingsPanel() {
  const { settings, setSettings } = useSiteSettings();
  const [draft, setDraft] = useState<ResolvedSiteSettings>(settings);
  const { kits } = useBrandKits();
  const themeKit = kits.find((kit) => kit.id === draft.theme.brandKitId);
  const swatches = paletteSwatches(themeKit?.resolvedDoc.palette);
  const [isSaving, setIsSaving] = useState(false);
  /**
   * Which swatch has its picker open, rather than whether one is.
   *
   * A single flag opened all three at once, since every swatch read the same
   * boolean.
   */
  const [openColor, setOpenColor] = useState<ThemeColorKey | null>(null);

  // Re-sync when the provider finishes its initial fetch, but never while the
  // user is mid-edit with unsaved changes.
  useEffect(() => {
    setDraft((current) => (isDirty(current, settings) ? current : settings));
  }, [settings]);

  // A font shows across the app the moment it is picked; leaving without
  // saving puts the saved ones back.
  const live = useRef(settings);
  live.current = settings;
  const { displayFont, sansFont, serifFont } = draft.theme;
  useEffect(() => {
    previewThemeFonts({ displayFont, sansFont, serifFont });
  }, [displayFont, sansFont, serifFont]);
  // The text size too: every size moves as the slider does.
  const { textScale } = draft.theme;
  useEffect(() => {
    applyTextScale({ textScale });
  }, [textScale]);
  useEffect(
    () => () => {
      previewThemeFonts(live.current.theme);
      applyTextScale(live.current.theme);
    },
    []
  );

  const setField = (key: TextFieldKey, value: string) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const setTheme = (key: keyof ResolvedSiteSettings["theme"], value: string) =>
    setDraft((d) => ({ ...d, theme: { ...d.theme, [key]: value } }));

  const bodyContrast = contrastRatio(
    draft.theme.foreground,
    draft.theme.background
  );
  const accentContrast = contrastRatio(
    draft.theme.accent,
    draft.theme.background
  );

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    const token = authStorage.getToken();
    if (!token) {
      toast.error("Sign in again to save settings");
      return;
    }

    setIsSaving(true);
    try {
      const saved = await settingsApi.update(draft, token);
      // Apply immediately so the admin sees the theme they just chose.
      setSettings(saved);
      setDraft(saved);
      posthog.capture("site_settings_updated");
      toast.success("Settings saved");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save settings"
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    setDraft(defaultSiteSettings(siteConfig));
    toast.message("Reset to defaults — save to apply");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Palette aria-hidden size={16} />
          Site settings
        </CardTitle>
      </CardHeader>

      <CardContent>
        <form className="space-y-8" onSubmit={(e) => void handleSubmit(e)}>
          <div className="grid gap-4 sm:grid-cols-2">
            {TEXT_FIELDS.map((field) => (
              <div className="space-y-2" key={field.key}>
                <Label htmlFor={`setting-${field.key}`}>{field.label}</Label>
                <Input
                  id={`setting-${field.key}`}
                  maxLength={200}
                  onChange={(e) => setField(field.key, e.target.value)}
                  size="lg"
                  type={field.type ?? "text"}
                  value={draft[field.key]}
                />
                {field.hint ? (
                  <p className="text-sm text-white/80">{field.hint}</p>
                ) : null}
              </div>
            ))}
          </div>

          <SiteKitField
            labelClass={labelClass}
            onChange={(brandKitId) =>
              setDraft((d) => ({ ...d, theme: { ...d.theme, brandKitId } }))
            }
            value={draft.theme.brandKitId}
          />

          <div className="space-y-4">
            <h3 className={labelClass}>Colors</h3>
            <div className="grid gap-4 sm:grid-cols-3">
              {COLOR_FIELDS.map(({ key, label }) => (
                <div className="space-y-2" key={key}>
                  <Label htmlFor={`color-${key}`}>{label}</Label>
                  <div className="relative flex items-center gap-2">
                    <button
                      aria-expanded={openColor === key}
                      aria-label={`Choose ${label.toLowerCase()} color`}
                      className="size-11 shrink-0 rounded-control border border-white/10"
                      id={`color-${key}`}
                      onClick={() =>
                        setOpenColor((current) =>
                          current === key ? null : key
                        )
                      }
                      style={{ backgroundColor: draft.theme[key] }}
                      type="button"
                    />

                    {/* Kept alongside the picker: pasting a brand hex is faster
                        than hunting for it on a gradient. */}
                    <Input
                      aria-label={`${label} hex value`}
                      face="mono"
                      onChange={(e) => setTheme(key, e.target.value)}
                      size="lg"
                      spellCheck={false}
                      value={draft.theme[key]}
                    />

                    {openColor === key ? (
                      <>
                        {/* Catches the click that dismisses the picker. Sits
                            under it, over everything else. */}
                        <button
                          aria-label="Close color picker"
                          className="fixed inset-0 z-40 cursor-default"
                          onClick={() => setOpenColor(null)}
                          type="button"
                        />
                        <div className="absolute top-12 left-0 z-50">
                          <OklchPicker
                            // Alpha is disabled deliberately: contrastRatio
                            // returns 0 for anything that is not a plain hex,
                            // so an rgba value would silently disable the
                            // WCAG warning below rather than fail loudly.
                            alpha={false}
                            onChange={(hex) => setTheme(key, hex)}
                            swatches={swatches}
                            value={draft.theme[key]}
                          />
                        </div>
                      </>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            {/* Nothing here can leave the site unstyled, but it can leave it
                unreadable — so say so before it ships. */}
            {bodyContrast < AA_NORMAL || accentContrast < 3 ? (
              <p className="flex items-start gap-2 text-amber-300/80 text-sm leading-relaxed">
                <TriangleAlert
                  aria-hidden
                  className="mt-px shrink-0"
                  size={14}
                />
                <span>
                  {/* tabular-nums: these recompute on every pointer move while
                      a color picker is being dragged, and proportional digits
                      make the sentence jitter as the ratio changes. */}
                  {bodyContrast < AA_NORMAL ? (
                    <>
                      Text on background is{" "}
                      <span className="tabular-nums">
                        {bodyContrast.toFixed(1)}
                      </span>
                      :1 — below the {AA_NORMAL}:1 WCAG AA minimum.{" "}
                    </>
                  ) : null}
                  {accentContrast < 3 ? (
                    <>
                      Accent on background is{" "}
                      <span className="tabular-nums">
                        {accentContrast.toFixed(1)}
                      </span>
                      :1 and may be hard to read.
                    </>
                  ) : null}
                </span>
              </p>
            ) : null}
          </div>

          <PinColorFields
            colors={draft.theme.pinColors}
            labelClass={labelClass}
            onChange={(pinColors) =>
              setDraft((d) => ({ ...d, theme: { ...d.theme, pinColors } }))
            }
            swatches={swatches}
          />

          <div className="space-y-4">
            <h3 className={labelClass}>Fonts</h3>
            {settings.typography ? (
              <p className="text-sm text-white/80">
                The site's brand kit sets the type sizes. The fonts are the ones
                picked here.
              </p>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-3">
              {(
                [
                  { key: "sansFont", label: "Sans" },
                  { key: "serifFont", label: "Serif" },
                  { key: "displayFont", label: "Display (titles)" },
                ] as const
              ).map(({ key, label }) => (
                <div className="space-y-2" key={key}>
                  <Label>{label}</Label>
                  <BoardFontPicker
                    kit={themeKit?.resolvedDoc ?? null}
                    label={`${label} font`}
                    onChange={(value) => {
                      if (value) {
                        setTheme(key, value);
                      }
                    }}
                    value={draft.theme[key]}
                    wide
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <h3 className={labelClass}>Text size</h3>
            <p className="text-sm text-white/80">
              Scales every text size in the app and on the site together.
            </p>
            <div className="flex items-center gap-4">
              <input
                aria-label="Text size"
                className="w-full max-w-sm accent-white"
                id="setting-textScale"
                max={TEXT_SCALE.max}
                min={TEXT_SCALE.min}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    theme: { ...d.theme, textScale: Number(e.target.value) },
                  }))
                }
                step={1}
                type="range"
                value={draft.theme.textScale}
              />
              <output
                className="w-14 text-right text-sm tabular-nums"
                htmlFor="setting-textScale"
              >
                {draft.theme.textScale}%
              </output>
              <Button
                disabled={draft.theme.textScale === TEXT_SCALE.default}
                onClick={() =>
                  setDraft((d) => ({
                    ...d,
                    theme: { ...d.theme, textScale: TEXT_SCALE.default },
                  }))
                }
                size="sm"
                type="button"
                variant="outline"
              >
                Reset
              </Button>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className={labelClass}>Background</h3>
            <div className="flex items-start gap-3">
              <Checkbox
                checked={draft.showShader}
                className="mt-0.5"
                id="setting-showShader"
                onChange={(e) =>
                  setDraft((d) => ({ ...d, showShader: e.target.checked }))
                }
              />
              <div className="space-y-1">
                <Label htmlFor="setting-showShader">Animated shader</Label>
                <p className="text-sm text-white/80">
                  Dithered gradient behind the gallery, tinted with the accent
                  color
                </p>
              </div>
            </div>
          </div>

          <div
            className="space-y-2 rounded-control border border-white/10 p-6"
            style={{
              background: draft.theme.background,
              color: draft.theme.foreground,
            }}
          >
            <p className="text-sm uppercase tracking-stamped opacity-40">
              Preview
            </p>
            <p
              className="font-bold text-2xl uppercase tracking-widest"
              style={{ color: draft.theme.accent }}
            >
              {draft.heroTitle || "Hero wordmark"}
            </p>
            <p className="text-sm opacity-70">{draft.tagline || "Tagline"}</p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              disabled={isSaving}
              size="lg"
              type="submit"
              variant="outline"
            >
              <Save aria-hidden size={16} />
              {isSaving ? "Saving…" : "Save settings"}
            </Button>
            <Button
              onClick={handleReset}
              size="lg"
              type="button"
              variant="ghost"
            >
              <RotateCcw aria-hidden size={16} />
              Reset to defaults
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

const isDirty = (a: ResolvedSiteSettings, b: ResolvedSiteSettings): boolean =>
  JSON.stringify(a) !== JSON.stringify(b);
