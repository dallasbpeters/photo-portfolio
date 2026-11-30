import {
  BookOpen,
  Coffee,
  CreditCard,
  FileImage,
  FileText,
  Frame,
  IdCard,
  Laptop,
  type LucideIcon,
  Milk,
  Monitor,
  Package,
  Presentation,
  Shirt,
  ShoppingBag,
  Signpost,
  Smartphone,
  Store,
  Tablet,
} from "lucide-react";
import { BOOK_TEMPLATES } from "./mockupBooks";
import { MOCKUP_GROUPS, MOCKUP_KINDS, type MockupKind } from "./settings";

/**
 * Which mockup: the 3D devices, print, merch and signs, and the baked book
 * photographs, each group a row of buttons with an icon and a name.
 */

const ICONS: Record<MockupKind, LucideIcon> = {
  billboard: Presentation,
  blade: Signpost,
  bottle: Milk,
  bottleSport: Milk,
  box: Package,
  card: CreditCard,
  cards: IdCard,
  fascia: Store,
  framed: Frame,
  laptop: Laptop,
  letterhead: FileText,
  monitor: Monitor,
  mug: Coffee,
  mugDiner: Coffee,
  phone: Smartphone,
  phoneAir: Smartphone,
  phonePro: Smartphone,
  poster: FileImage,
  tablet: Tablet,
  tablet13: Tablet,
  tee: Shirt,
  tote: ShoppingBag,
};

/** What is picked: a 3D kind, or a book template's id. */
export type MockupPick =
  | { book: string; kind?: undefined }
  | { book?: undefined; kind: MockupKind };

export function MockupPicker({
  onPick,
  picked,
}: {
  onPick: (pick: MockupPick) => void;
  picked: MockupPick;
}) {
  return (
    <div className="mockup__picker">
      {MOCKUP_GROUPS.map((group) => (
        <div className="mockup__group" key={group}>
          <span className="svg3d__heading">{group}</span>
          <div className="mockup__tiles">
            {MOCKUP_KINDS.filter((k) => k.group === group).map((k) => {
              const Icon = ICONS[k.id];
              return (
                <button
                  aria-pressed={picked.kind === k.id}
                  className="mockup__tile"
                  key={k.id}
                  onClick={() => onPick({ kind: k.id })}
                  type="button"
                >
                  <Icon aria-hidden size={18} strokeWidth={1.5} />
                  {k.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div className="mockup__group">
        <span className="svg3d__heading">Books (photographs)</span>
        <div className="mockup__tiles">
          {BOOK_TEMPLATES.map((t) => (
            <button
              aria-pressed={picked.book === t.id}
              className="mockup__tile"
              key={t.id}
              onClick={() => onPick({ book: t.id })}
              title={t.label}
              type="button"
            >
              <BookOpen aria-hidden size={18} strokeWidth={1.5} />
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
