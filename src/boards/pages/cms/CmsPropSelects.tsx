import { Fragment } from "react";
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
import { CmsDesignedSetting } from "./CmsDesignedSetting";
import { bindableFields, propField, withProp } from "./cmsEdit";

const NONE = "__none";

/**
 * A layer's props, each from a field of the collection it reads: its words
 * and pictures first, then (a card) every setting of its look, grouped as
 * its own panel groups them and folded until one is connected. A setting
 * lists only the fields it can read: a Color field for a color, a Number
 * for a size, a Toggle to turn a part on or off. A setting left "Designed"
 * shows its own control under it: from a field, or set here, never neither.
 */
export function CmsPropSelects({
  element,
  onElement,
  own,
  setCms,
  source,
}: {
  element: ReviewConceptElement;
  /** Writes the layer back, for a setting set by hand here. */
  onElement?: (next: ReviewConceptElement) => void;
  own: PageCms | undefined;
  setCms: (cms: PageCms | undefined) => void;
  source: CmsCollection;
}) {
  // A tooltip's words only where the layer has a tooltip to say them.
  const all = cmsPropsOf(element.kind).filter(
    (prop) => prop !== "tooltip" || Boolean(element.tooltip)
  );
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
    <Fragment key={prop}>
      <PageSelect
        label={`${CMS_PROP_LABELS[prop]} from`}
        onChange={(field) =>
          setCms(withProp(own, element.id, prop, field === NONE ? null : field))
        }
        options={[{ label: "Designed", value: NONE }, ...fieldsFor(prop)]}
        value={propField(own, element.id, prop) ?? NONE}
      />
      {onElement && isCardSetting(prop) && !propField(own, element.id, prop) ? (
        <CmsDesignedSetting
          element={element}
          onChange={onElement}
          setting={prop}
        />
      ) : null}
    </Fragment>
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
