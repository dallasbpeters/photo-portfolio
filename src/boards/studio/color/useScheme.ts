import { useEffect, useMemo, useState } from "react";
import type {
  LightnessRamp,
  PaletteEntry,
} from "../../../../config/brandKit.js";
import { MAX_PALETTE } from "../../../../config/brandKit.js";
import { paletteIds } from "../../../../config/paletteBinding.js";
import { hexToOklch, oklchToHex, toSrgbGamut } from "../../../lib/oklch";
import type { Lch } from "./SchemeDials";
import {
  buildScheme,
  type Manual,
  SCHEME_DEFAULTS,
  type SchemeOptions,
} from "./scheme";
import {
  type Arrangement,
  alignedColors,
  emptyArrangement,
  type Member,
  spreadMembers,
  swatchOrder,
} from "./schemeArrangement";

/**
 * The Palette Builder's state: the anchor, the settings, and what's been
 * done to single colors (locked as they are, or set by hand).
 *
 * "Individual colors" is one switch over everything set by hand. Off, every
 * color follows the anchor and the settings again; what was set is kept, so
 * switching it back on brings the hand-set colors back as they were.
 */

export type Settings = Omit<SchemeOptions, "anchor" | "locked" | "manual">;

const START = "#2f7cf6";
const turn = (h: number) => ((h % 360) + 360) % 360;

function editMember(member: Member, change: Manual, selected: boolean): Member {
  const { ramp } = member;
  if (ramp) {
    return {
      ...member,
      ramp: { ...ramp, c: change.c ?? ramp.c, h: change.h ?? ramp.h },
    };
  }
  return {
    ...member,
    c: change.c ?? member.c,
    h: selected ? (change.h ?? member.h) : member.h,
    l: change.l ?? member.l,
  };
}

export const lchOf = (hex: string): Lch => {
  const c = hexToOklch(hex) ?? hexToOklch(START);
  return { c: c?.c ?? 0, h: c?.h ?? 0, l: c?.l ?? 0.6 };
};

/** What's kept between visits: everything the palette is made from. */
interface Saved {
  arrangement: Arrangement;
  /** The brand colors it was loaded from, by position: their names and roles. */
  base: PaletteEntry[] | null;
  individual: boolean;
  lch: Lch;
  locked: (string | null)[];
  manual: (Manual | null)[];
  roles: Record<number, string>;
  settings: Settings;
}

const readSaved = (key: string): Partial<Saved> => {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "null") as unknown;
    return raw && typeof raw === "object" ? (raw as Partial<Saved>) : {};
  } catch {
    return {};
  }
};

const isLch = (v: unknown): v is Lch =>
  typeof v === "object" &&
  v !== null &&
  ["c", "h", "l"].every(
    (k) => typeof (v as Record<string, unknown>)[k] === "number"
  );

/**
 * @param first       the color a new palette starts from (the brand's first)
 * @param storageKey  where this palette is kept in the browser, so leaving
 *                    the tool (or closing the Studio) and coming back finds
 *                    it as it was; one per brand kit
 */
export const useScheme = (first: string | undefined, storageKey: string) => {
  const [saved] = useState(() => readSaved(storageKey));
  // The anchor as numbers, not a hex read back: a grey remembers its hue.
  const [lch, setLch] = useState<Lch>(() =>
    isLch(saved.lch) ? saved.lch : lchOf(first ?? "")
  );
  const anchor = useMemo(
    () => oklchToHex(toSrgbGamut({ a: 1, ...lch })),
    [lch]
  );
  const [settings, setSettings] = useState<Settings>({
    ...SCHEME_DEFAULTS,
    ...(saved.settings ?? {}),
  });
  const [locked, setLocked] = useState<(string | null)[]>(
    Array.isArray(saved.locked) ? saved.locked : []
  );
  const [manual, setManual] = useState<(Manual | null)[]>(
    Array.isArray(saved.manual) ? saved.manual : []
  );
  const [individual, setIndividual] = useState(saved.individual !== false);
  const [base, setBase] = useState<PaletteEntry[] | null>(
    Array.isArray(saved.base) ? saved.base : null
  );
  const [roles, setRoles] = useState<Record<number, string>>(saved.roles ?? {});
  const [arrangement, setArrangement] = useState<Arrangement>(
    saved.arrangement ?? emptyArrangement()
  );
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    const keep: Saved = {
      arrangement,
      base,
      individual,
      lch,
      locked,
      manual,
      roles,
      settings,
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(keep));
    } catch {
      // Remembering is a convenience.
    }
  }, [
    arrangement,
    base,
    individual,
    lch,
    locked,
    manual,
    roles,
    settings,
    storageKey,
  ]);

  /**
   * The brand's own palette, loaded to be edited: its first color is the
   * anchor and every other one is set by hand to exactly what it is, so
   * nothing changes until something is changed. Names and roles are kept by
   * position, for saving back.
   */
  const loadBrand = (entries: PaletteEntry[], kitId?: string) => {
    const [head, ...rest] = entries.slice(0, MAX_PALETTE);
    if (!head) {
      return;
    }
    const next = emptyArrangement();
    const tones = new Map<string, Lch>();
    for (const [i, entry] of entries.entries()) {
      if (!entry.group) {
        continue;
      }
      const color = lchOf(entry.value);
      const tone = tones.get(entry.group) ?? color;
      tones.set(entry.group, tone);
      next.members[i] = {
        ...tone,
        group: entry.group,
        h: color.h,
        ramp: entry.ramp,
      };
    }
    if (kitId) {
      next.targetIds[kitId] = paletteIds(entries);
    }
    setArrangement(next);
    setLch(lchOf(head.value));
    setManual([null, ...rest.map((e) => lchOf(e.value))]);
    setLocked([]);
    setIndividual(true);
    setRoles({});
    setPicked(null);
    setBase(entries.slice(0, MAX_PALETTE));
    setSettings((was) => ({
      ...was,
      count: Math.max(2, rest.length + 1),
      matchChroma: false,
      model: "balance",
      neutrals: 0,
    }));
  };

  /** A new palette from the defaults: nothing loaded, nothing set by hand. */
  const startOver = () => {
    setLch(lchOf(first ?? ""));
    setManual([]);
    setLocked([]);
    setBase(null);
    setArrangement(emptyArrangement());
    setRoles({});
    setPicked(null);
    setSettings(SCHEME_DEFAULTS);
  };

  const generated = useMemo(
    () =>
      buildScheme({
        ...settings,
        anchor,
        locked,
        manual: individual ? manual : [],
      }),
    [anchor, individual, locked, manual, settings]
  );

  // Where the anchor sits: first, except in a ramp, where it takes the step
  // nearest its own lightness.
  const anchorAt = Math.max(0, generated.indexOf(anchor.toLowerCase()));
  const order = swatchOrder(generated.length, arrangement.order);
  const displayedMembers = spreadMembers(arrangement.members, order);
  const colors = individual
    ? alignedColors(generated, displayedMembers, locked)
    : generated;
  // The color the dials point at: the anchor unless another is picked (and
  // single colors are on, and it's still there).
  const selected =
    individual && picked !== null && picked < colors.length && !locked[picked]
      ? picked
      : anchorAt;

  /** The selected color's numbers: what was set by hand over what it is. */
  const selectedLch: Lch =
    (individual && displayedMembers[selected]) ||
    (selected === anchorAt
      ? lch
      : { ...lchOf(colors[selected] ?? ""), ...(manual[selected] ?? {}) });

  /** Sets some of a color's lightness, chroma and hue. */
  const setColor = (i: number, next: Manual) => {
    const clean = {
      ...next,
      ...(next.h === undefined ? {} : { h: turn(next.h) }),
    };
    if (individual && arrangement.members[i]) {
      setArrangement((was) => {
        const member = was.members[i];
        const members = { ...was.members };
        for (const [slot, peer] of Object.entries(was.members)) {
          if (peer.group !== member.group) {
            continue;
          }
          members[Number(slot)] = editMember(peer, clean, Number(slot) === i);
        }
        return { ...was, members };
      });
      return;
    }
    if (i === anchorAt) {
      setLch((was) => ({ ...was, ...clean }));
      return;
    }
    if (!individual) {
      return;
    }
    setManual((was) => {
      const out = [...was];
      out[i] = { ...(out[i] ?? {}), ...clean };
      return out;
    });
  };

  const setGroup = (label: string) => {
    const group = label.trim();
    if (group === (arrangement.members[selected]?.group ?? "")) {
      return;
    }
    const color = group ? selectedLch : lchOf(colors[selected]);
    if (!group && arrangement.members[selected]) {
      if (selected === anchorAt) {
        setLch(color);
      } else {
        setManual((was) => {
          const next = [...was];
          next[selected] = color;
          return next;
        });
      }
    }
    setArrangement((was) => {
      const members: Record<number, Member> = { ...was.members };
      if (group) {
        const peer = Object.values(members).find((m) => m.group === group);
        members[selected] = {
          c: peer?.c ?? color.c,
          group,
          h: color.h,
          l: peer?.l ?? color.l,
          ramp: peer?.ramp,
        };
      } else {
        delete members[selected];
      }
      return { ...was, members };
    });
  };

  const addShade = () => {
    const member = arrangement.members[selected];
    const index = colors.length;
    if (!member?.ramp || index >= MAX_PALETTE) {
      return;
    }
    const slots = order.filter(
      (i) => arrangement.members[i]?.group === member.group
    );
    const next = [...order];
    next.splice(order.indexOf(slots.at(-1) ?? selected) + 1, 0, index);
    setArrangement((was) => ({
      ...was,
      members: { ...was.members, [index]: { ...member } },
      order: next,
    }));
    setLocked((was) => was.map((value, i) => (i === index ? null : value)));
    setSettings((was) => ({ ...was, count: index + 1 }));
  };

  return {
    addShade,
    anchor,
    anchorAt,
    arrangement,
    /** The brand colors this was loaded from, when it was. */
    base,
    colors,
    /** True when this color has been set by hand (and that's switched on). */
    held: (i: number) => individual && i !== anchorAt && Boolean(manual[i]),
    individual,
    loadBrand,
    locked,
    move: (slot: number, to: number) => {
      const next = order.filter((i) => i !== slot);
      next.splice(order.indexOf(to), 0, slot);
      setArrangement((was) => ({ ...was, order: next }));
    },
    order,
    /** Gives a hand-set color back to the anchor and the settings. */
    release: (i: number) =>
      setManual((was) => was.map((m, k) => (k === i ? null : m))),
    roles,
    select: setPicked,
    selected,
    selectedLch,
    setAnchor: (hex: string) => setLch(lchOf(hex)),
    setArrangement,
    setColor,
    setGroup,
    setIndividual,
    setRamp: (ramp: LightnessRamp | undefined) => {
      setArrangement((was) => {
        const group = was.members[selected]?.group;
        const next = { ...was.members };
        for (const [i, member] of Object.entries(was.members)) {
          if (member.group === group) {
            next[Number(i)] = { ...member, ramp };
          }
        }
        return { ...was, members: next };
      });
    },
    setRole: (index: number, role: string) =>
      setRoles((was) => ({ ...was, [index]: role })),
    setSettings: (next: Partial<Settings>) =>
      setSettings((was) => ({ ...was, ...next })),
    settings,
    startOver,
    toggleLock: (i: number) =>
      setLocked((was) => {
        const out = [...was];
        const now = was[i] ?? null;
        out[i] = now === null ? (colors[i] ?? null) : null;
        return out;
      }),
    unlockAll: () => setLocked([]),
  };
};
