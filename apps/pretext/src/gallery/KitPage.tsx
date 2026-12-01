import type { ComponentType } from "react";
import { useState } from "react";
import { Card } from "../kit/Card";
import { Input } from "../kit/Input";
import { Link } from "../kit/Link";
import { Text } from "../kit/Text";
import { KitSync } from "../kitSync/KitSync";
import "../shell/KitPage.css";
import { AccordionGallery } from "./AccordionGallery";
import { AlertGallery } from "./AlertGallery";
import { AvatarGallery } from "./AvatarGallery";
import { BadgeGallery } from "./BadgeGallery";
import { ButtonGallery } from "./ButtonGallery";
import { ButtonGroupGallery } from "./ButtonGroupGallery";
import { CardGallery } from "./CardGallery";
import { CheckboxGallery } from "./CheckboxGallery";
import { ColorGallery } from "./ColorGallery";
import { DialogGallery } from "./DialogGallery";
import { DividerGallery } from "./DividerGallery";
import { GuidelinesGallery } from "./GuidelinesGallery";
import { IconGallery } from "./IconGallery";
import { InputGallery } from "./InputGallery";
import { LabelGallery } from "./LabelGallery";
import { LinkGallery } from "./LinkGallery";
import { ListItemGallery } from "./ListItemGallery";
import { MenuGallery } from "./MenuGallery";
import { NavbarGallery } from "./NavbarGallery";
import { PanelGallery } from "./PanelGallery";
import { ProcessSequenceGallery } from "./ProcessSequenceGallery";
import { ProgressGallery } from "./ProgressGallery";
import { RichTextEditorGallery } from "./RichTextEditorGallery";
import { SelectGallery } from "./SelectGallery";
import { SkeletonGallery } from "./SkeletonGallery";
import { TableGallery } from "./TableGallery";
import { TabsGallery } from "./TabsGallery";
import { TagGallery } from "./TagGallery";
import { TextareaGallery } from "./TextareaGallery";
import { TextGallery } from "./TextGallery";
import { ToastGallery } from "./ToastGallery";
import { TooltipGallery } from "./TooltipGallery";
import { UploadGallery } from "./UploadGallery";

interface KitSection {
  Gallery: ComponentType;
  group:
    | "Guidelines"
    | "Theme"
    | "Actions"
    | "Forms"
    | "Status"
    | "Surfaces"
    | "Type";
  name: string;
}

/** Every gallery in src/gallery, grouped the way the brand-kit doc reads. */
export const KIT_SECTIONS: KitSection[] = [
  { Gallery: GuidelinesGallery, group: "Guidelines", name: "Guidelines" },
  { Gallery: ColorGallery, group: "Theme", name: "Colors" },
  { Gallery: ButtonGallery, group: "Actions", name: "Button" },
  { Gallery: ButtonGroupGallery, group: "Actions", name: "Button Group" },
  { Gallery: LinkGallery, group: "Actions", name: "Link" },
  { Gallery: MenuGallery, group: "Actions", name: "Menu" },
  { Gallery: InputGallery, group: "Forms", name: "Input" },
  { Gallery: TextareaGallery, group: "Forms", name: "Textarea" },
  { Gallery: RichTextEditorGallery, group: "Forms", name: "Rich Text Editor" },
  { Gallery: CheckboxGallery, group: "Forms", name: "Checkbox" },
  { Gallery: SelectGallery, group: "Forms", name: "Select" },
  { Gallery: UploadGallery, group: "Forms", name: "Upload" },
  { Gallery: LabelGallery, group: "Forms", name: "Label" },
  { Gallery: BadgeGallery, group: "Status", name: "Badge" },
  { Gallery: TagGallery, group: "Status", name: "Tag" },
  { Gallery: AlertGallery, group: "Status", name: "Alert" },
  { Gallery: ProgressGallery, group: "Status", name: "Progress" },
  { Gallery: SkeletonGallery, group: "Status", name: "Skeleton" },
  { Gallery: TooltipGallery, group: "Status", name: "Tooltip" },
  { Gallery: ToastGallery, group: "Status", name: "Toast" },
  { Gallery: AvatarGallery, group: "Status", name: "Avatar" },
  { Gallery: IconGallery, group: "Status", name: "Icon" },
  { Gallery: CardGallery, group: "Surfaces", name: "Card" },
  { Gallery: DialogGallery, group: "Surfaces", name: "Dialog" },
  { Gallery: PanelGallery, group: "Surfaces", name: "Panel" },
  { Gallery: AccordionGallery, group: "Surfaces", name: "Accordion" },
  { Gallery: TabsGallery, group: "Surfaces", name: "Tabs" },
  { Gallery: TableGallery, group: "Surfaces", name: "Table" },
  { Gallery: ListItemGallery, group: "Surfaces", name: "List Item" },
  { Gallery: NavbarGallery, group: "Surfaces", name: "Navbar" },
  { Gallery: DividerGallery, group: "Surfaces", name: "Divider" },
  {
    Gallery: ProcessSequenceGallery,
    group: "Surfaces",
    name: "Process Sequence",
  },
  { Gallery: TextGallery, group: "Type", name: "Text" },
];

const WHITESPACE = /\s+/g;
const slug = (name: string) =>
  `kit-${name.toLowerCase().replace(WHITESPACE, "-")}`;

const scrollTo = (name: string) => {
  document
    .getElementById(slug(name))
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
};

export function KitPage() {
  const [filter, setFilter] = useState("");
  const needle = filter.trim().toLowerCase();
  const shown = KIT_SECTIONS.filter(
    (section) =>
      !needle ||
      section.name.toLowerCase().includes(needle) ||
      section.group.toLowerCase().includes(needle)
  );
  return (
    <main className="kit-page">
      <div className="kit-page__head">
        <Text variant="h1">Component kit</Text>
        <Text variant="lead">
          Every Pretex[t] component and variant, built from the brand-kit doc.
          The demo app uses only these.
        </Text>
        <KitSync />
      </div>
      <div className="kit-page__layout">
        <nav aria-label="Components" className="kit-page__nav">
          <Input
            label="Filter components"
            onValueChange={setFilter}
            placeholder="Filter components"
            value={filter}
          />
          <ul className="kit-page__index">
            {shown.map((section) => (
              <li key={section.name}>
                <Link
                  href={"#/kit"}
                  onClick={(event) => {
                    event.preventDefault();
                    scrollTo(section.name);
                  }}
                >
                  {section.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="kit-page__sections">
          {shown.length === 0 ? (
            <Text role="status" variant="body">
              No component is called “{filter.trim()}”.
            </Text>
          ) : null}
          {shown.map(({ Gallery, group, name }) => (
            <section
              aria-labelledby={`${slug(name)}-title`}
              className="kit-page__section"
              id={slug(name)}
              key={name}
            >
              <Text variant="section-heading">{group}</Text>
              <Text id={`${slug(name)}-title`} variant="h2">
                {name}
              </Text>
              {/* Each component on its own card, so its edges and the ground
                  it sits on read the same for every one. */}
              <Card className="kit-page__card">
                <div className="kit-page__gallery">
                  <Gallery />
                </div>
              </Card>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
