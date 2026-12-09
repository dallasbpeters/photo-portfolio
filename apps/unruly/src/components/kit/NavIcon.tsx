import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import Calendar03Icon from "@hugeicons-pro/core-stroke-sharp/Calendar03Icon";
import CreditCardIcon from "@hugeicons-pro/core-stroke-sharp/CreditCardIcon";
import Logout01Icon from "@hugeicons-pro/core-stroke-sharp/Logout01Icon";
import Mic01Icon from "@hugeicons-pro/core-stroke-sharp/Mic01Icon";
import News01Icon from "@hugeicons-pro/core-stroke-sharp/News01Icon";
import PencilEdit02Icon from "@hugeicons-pro/core-stroke-sharp/PencilEdit02Icon";
import Plug01Icon from "@hugeicons-pro/core-stroke-sharp/Plug01Icon";
import RssIcon from "@hugeicons-pro/core-stroke-sharp/RssIcon";
import SentIcon from "@hugeicons-pro/core-stroke-sharp/SentIcon";
import TaskDone01Icon from "@hugeicons-pro/core-stroke-sharp/TaskDone01Icon";
import UserGroupIcon from "@hugeicons-pro/core-stroke-sharp/UserGroupIcon";

/**
 * The nav's icons: Hugeicons stroke sharp, the set Pretext uses, from the
 * licensed package (HUGEICONS_TOKEN). Drawn at 20px in the label's colour.
 */

const ICONS = {
  billing: CreditCardIcon,
  calendar: Calendar03Icon,
  desk: PencilEdit02Icon,
  feed: RssIcon,
  integrations: Plug01Icon,
  people: UserGroupIcon,
  published: SentIcon,
  review: TaskDone01Icon,
  signOut: Logout01Icon,
  voice: Mic01Icon,
  wire: News01Icon,
} satisfies Record<string, IconSvgElement>;

export type NavIconName = keyof typeof ICONS;

export function NavIcon({ name }: { name: NavIconName }) {
  return (
    <HugeiconsIcon
      aria-hidden="true"
      className="nav__icon"
      color="currentColor"
      icon={ICONS[name]}
      size={20}
      strokeWidth={1.5}
    />
  );
}
