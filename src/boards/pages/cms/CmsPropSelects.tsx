import type { PageCms } from "../../../../config/cmsBinding.js";
import {
  CARD_SETTINGS,
  isCardSetting,
} from "../../../../config/cmsCardSettings.js";
import type { CmsCollection } from "../../../../config/cmsModel.js";
import {
  CMS_PROP_LABELS,
  type CmsProp,
  cmsPropsOf,
  cmsPropTarget,
} from "../../../../config/cmsProps.js";
import type { ReviewConceptElement } from "../../../../config/reviewConcept.js";
import { PageSelect } from "../PageFields";
import { PageSection } from "../PageSection";
import { bindableFields, propField, withProp } from "./cmsEdit";

const NONE = "__none";

/**
 * A layer's props, each from a field of the collection it reads: its words
 * and pictures first, then (a card) every setting of its look, grouped as
 * its own panel groups them and folded until one is connected. A setting
 * lists only the fields it can read: a Color field for a color, a Number
 * for a size, a Toggle to turn a part on or off.
 */
export function CmsPropSelects({
  element,
  own,
  setCms,
  source,
}: {
  element: ReviewConceptElement;
  own: PageCms | undefined;
  setCms: (cms: PageCms | undefined) => void;
  source: CmsCollection;
}) {
  const all = cmsPropsOf(element.kind);
  // Only what this collection can fill: a setting with no field of its
  // kind offers nothing but "Designed", so it isn't shown (one already
  // connected stays, to be changed).
  const fieldsFor = (prop: CmsProp) =>
    bindableFields(source, cmsPropTarget(prop));
  const props = all.filter(
    (prop) => fieldsFor(prop).length > 0 || propField(own, element.id, prop)
  );
  const hidden = all.length - props.length;
  const select = (prop: CmsProp) => (
    <PageSelect
      key={prop}
      label={`${CMS_PROP_LABELS[prop]} from`}
      onChange={(field) =>
        setCms(withProp(own, element.id, prop, field === NONE ? null : field))
      }
      options={[{ label: "Designed", value: NONE }, ...fieldsFor(prop)]}
      value={propField(own, element.id, prop) ?? NONE}
    />
  );
  const groups = new Map<string, CmsProp[]>();
  for (const prop of props) {
    if (isCardSetting(prop)) {
      const { group } = CARD_SETTINGS[prop];
      groups.set(group, [...(groups.get(group) ?? []), prop]);
    }
  }
  return (
    <>
      {props.filter((p) => !isCardSetting(p)).map(select)}
      {[...groups].map(([group, inGroup]) => (
        <PageSection
          key={group}
          open={inGroup.some((p) => propField(own, element.id, p))}
          title={`${group} from the CMS`}
        >
          {inGroup.map(select)}
        </PageSection>
      ))}
      {hidden > 0 ? (
        <p className="page-builder__hint">
          More of its settings can come from the CMS once {source.name} has
          Color, Number, Toggle or Select fields to fill them.
        </p>
      ) : null}
    </>
  );
}
