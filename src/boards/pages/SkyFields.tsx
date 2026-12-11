import useSWR from "swr";
import type { PageContentSection } from "../../../config/pageSections.js";
import {
  defaultSky,
  SKY_RANGES,
  SKY_TIME_LABELS,
  SKY_TIMES,
  type SkyData,
  type SkyTime,
  skyLookOf,
} from "../../../config/pageSky.js";
import { collectionsApi } from "../../services/libraryService";
import { ColorWell } from "../ColorWell";
import { PageField, PageNumber, PageSelect } from "./PageFields";

/**
 * A Sky section's fields: the collection its clouds come from, how many,
 * how big, how fast and how far they rise, the time of day, and whether
 * visitors get a switch between the times.
 */
export function SkyFields({
  change,
  section,
}: {
  change: (patch: Partial<PageContentSection>) => void;
  section: PageContentSection;
}) {
  const sky = section.sky ?? defaultSky();
  const set = (patch: Partial<SkyData>) =>
    change({ sky: { ...sky, ...patch } });
  const { data: collections = [] } = useSWR(["sky-collections"], () =>
    collectionsApi.list()
  );
  const pickCollection = async (id: string) => {
    if (id === "none") {
      set({ collectionId: "", images: [] });
      return;
    }
    const collection = await collectionsApi.get(id);
    const images = (collection.items ?? [])
      .filter((item) => item.kind === "image")
      .map((item) => item.url);
    set({ collectionId: id, images });
  };
  return (
    <>
      <PageSelect
        label="Clouds from the collection"
        onChange={(id) => void pickCollection(id)}
        options={[
          { label: "None", value: "none" },
          ...collections.map((c) => ({
            label: `${c.name} (${c.itemCount ?? 0})`,
            value: c.id,
          })),
        ]}
        value={sky.collectionId || "none"}
      />
      <p className="page-builder__hint">
        {sky.images.length
          ? `${sky.images.length} cloud pictures. Transparent PNGs look best.`
          : "Pick a collection of cloud pictures."}
      </p>
      <PageSelect
        label="Time of day"
        onChange={(time) => set({ time: time as SkyTime })}
        options={SKY_TIMES.map((t) => ({
          label: SKY_TIME_LABELS[t],
          value: t,
        }))}
        value={sky.time}
      />
      <SkyColors set={set} sky={sky} />
      <PageSelect
        label="Visitors can switch the time"
        onChange={(v) => set({ switcher: v === "yes" })}
        options={[
          { label: "No", value: "no" },
          { label: "Yes", value: "yes" },
        ]}
        value={sky.switcher ? "yes" : "no"}
      />
      {/* Two to a row, as X and Y are. */}
      <div className="page-builder__numbers">
        {(
          [
            ["count", "Clouds"],
            ["size", "Cloud size (%)"],
            ["speed", "Drift forward (%)"],
            ["parallax", "Fly in on scroll (%)"],
          ] as const
        ).map(([key, label]) => (
          <PageNumber
            key={key}
            label={label}
            max={SKY_RANGES[key].max}
            min={SKY_RANGES[key].min}
            onChange={(value) => set({ [key]: value })}
            value={sky[key]}
          />
        ))}
      </div>
    </>
  );
}

const STOP_LABELS = ["Sky top", "Sky middle", "Sky bottom"];
/** Each swatch's name under it, short: the row says whose colors they are. */
const STOP_SHORT = ["Top", "Middle", "Bottom"];

/**
 * The colors of the time of day picked: the sky's top, middle and bottom,
 * and a tint over the clouds. Each time keeps its own, so a visitor's switch
 * shows them all; Reset goes back to the time's preset.
 */
function SkyColors({
  set,
  sky,
}: {
  set: (patch: Partial<SkyData>) => void;
  sky: SkyData;
}) {
  const look = skyLookOf(sky, sky.time);
  const name = SKY_TIME_LABELS[sky.time];
  const setLook = (patch: Partial<typeof look>) =>
    set({ looks: { ...sky.looks, [sky.time]: { ...look, ...patch } } });
  return (
    <>
      {/* One row, each swatch named under it: the sky top to bottom, then
          the clouds' tint. */}
      <PageField label={`${name} colors`}>
        <div className="sky-colors">
          {STOP_LABELS.map((label, i) => (
            <span className="sky-colors__stop" key={label}>
              <ColorWell
                alpha={false}
                label={`${label} (${name})`}
                noVars
                onChange={(color) =>
                  color &&
                  setLook({
                    stops: look.stops.map((c, j) => (j === i ? color : c)),
                  })
                }
                value={look.stops[i] ?? "#000000"}
              />
              <small>{STOP_SHORT[i]}</small>
            </span>
          ))}
          <span className="sky-colors__stop">
            <ColorWell
              allowNone
              label={`Cloud tint (${name})`}
              noVars
              onChange={(tint) => setLook({ tint: tint ?? "" })}
              value={look.tint}
            />
            <small>Clouds</small>
          </span>
        </div>
      </PageField>
      {sky.looks[sky.time] ? (
        <button
          className="page-builder__button"
          onClick={() => {
            const { [sky.time]: _reset, ...rest } = sky.looks;
            set({ looks: rest });
          }}
          type="button"
        >
          Reset {name} to its preset colors
        </button>
      ) : null}
    </>
  );
}
