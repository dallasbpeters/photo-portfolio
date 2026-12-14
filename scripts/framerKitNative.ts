/**
 * The four kit components that use Base UI (avatar, select, accordion,
 * panel), written with plain elements and their own state. A Framer code
 * file cannot import Base UI, so each keeps the same classes and props and
 * holds what Base UI held: which option is picked, what is open.
 */

const IMPORT = /^import \{ \w+ \} from "@base-ui\/react\/\w+";\n/m;
const BASE_UI_NOTE = /^\/\*\* \w+: requires @base-ui\/react[^\n]*\n/m;
const USE_STATE = 'import { useState } from "react";\n';
const CHEVRON = /<Select\.Icon>([\s\S]*?)<\/Select\.Icon>/;
const SELECT_BODY =
  / {2}return \(\n {4}<Select\.Root[\s\S]*<\/Select\.Root>\n {2}\);/;
const SELECT_FIRST = /defaultValue=\{placeholder \? null : ("[^"]*")\}/;
const AVATAR_BODY =
  / {2}return \(\n {4}<Avatar\.Root[\s\S]*<\/Avatar\.Root>\n {2}\);/;
const PANEL_TYPE = /type (\w+)Props = Pick<Collapsible\.Root\.Props[^\n]*/;
const PANEL_SIGNATURE = /defaultOpen = true, \.\.\.props \}: (\w+)Props\) \{\n/;
const ACCORDION_ROOT =
  / {2}return <Accordion\.Root className="([\w-]+)" defaultValue=\{[^}]*\}>/;

const ACCORDION_DETAILS =
  '<div style={{ minHeight: 0, overflow: "hidden" }}><div style={{ paddingTop: 8, whiteSpace: "pre-wrap" }}>{details}</div></div></div>';

const select = (tsx: string, cls: string): string => {
  const chevron = CHEVRON.exec(tsx)?.[1] ?? "";
  const first = SELECT_FIRST.exec(tsx)?.[1] ?? "null";
  return tsx
    .replace(IMPORT, USE_STATE)
    .replace(BASE_UI_NOTE, "")
    .replace(
      SELECT_BODY,
      `  const [own, setOwn] = useState<string | null>(placeholder ? null : ${first});
  const [open, setOpen] = useState(false);
  const picked = value === undefined ? own : value;
  const pick = (option: string) => {
    setOwn(option);
    setOpen(false);
    if (onValueChange) {
      onValueChange(option);
    }
  };
  return (
    <div className={className ? \`${cls} \${className}\` : "${cls}"} style={{ position: "relative" }}>
      <button type="button" className="${cls}__trigger" aria-haspopup="listbox" aria-expanded={open} aria-label={placeholder || ${first === "null" ? '"Choose"' : first}} onClick={() => setOpen(!open)}>
        <span>{picked || placeholder}</span>
        ${chevron}
      </button>
      {open ? (
        <div className="${cls}__positioner" style={{ position: "absolute", top: "100%", left: 0, marginTop: 4, minWidth: "100%", zIndex: 10 }}>
          <div className="${cls}__list" role="listbox">
            {options.map((option) => (
              <div
                className="${cls}__item"
                role="option"
                aria-selected={option === picked}
                tabIndex={0}
                key={option}
                onClick={() => pick(option)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    pick(option);
                  }
                }}
              >
                {option}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );`
    );
};

const avatar = (tsx: string, cls: string): string =>
  tsx.replace(IMPORT, "").replace(
    AVATAR_BODY,
    `  return (
    <span role="img" aria-label={alt || initials || "Avatar"} className={["${cls}", className].filter(Boolean).join(" ")}>
      {src ? <img src={src} alt="" /> : <span>{initials || "?"}</span>}
    </span>
  );`
  );

const panel = (tsx: string): string =>
  tsx
    .replace(IMPORT, USE_STATE)
    .replace(
      PANEL_TYPE,
      'type $1Props = { open?: boolean; defaultOpen?: boolean; onOpenChange?: (open: boolean) => void; className?: string; toggleSide?: "left" | "right" };'
    )
    .replace(
      PANEL_SIGNATURE,
      `defaultOpen = true, open: held, onOpenChange }: $1Props) {
  const [own, setOwn] = useState(defaultOpen);
  const open = held === undefined ? own : held;
  const toggle = () => {
    setOwn(!open);
    if (onOpenChange) {
      onOpenChange(!open);
    }
  };
`
    )
    .replace(
      "<Collapsible.Root {...props} defaultOpen={defaultOpen} ",
      "<div data-panel-open={String(open)} "
    )
    .replace("</Collapsible.Root>", "</div>")
    // React's types of some versions do not know `inert`.
    .replace("<div inert ", '<div {...({ inert: "" } as any)} ')
    .replace("<Collapsible.Panel className=", "{open ? <div className=")
    .replace("</Collapsible.Panel>", "</div> : null}")
    .replace(
      "<Collapsible.Trigger className=",
      '<button type="button" aria-expanded={open} onClick={toggle} className='
    );

const accordion = (tsx: string): string =>
  tsx
    .replace(IMPORT, USE_STATE)
    .replace(
      ACCORDION_ROOT,
      '  const [open, setOpen] = useState(defaultOpen);\n  return <div className="$1">'
    )
    .replace('<Accordion.Item value="details">', "<div>")
    .replace("</Accordion.Item>", "</div>")
    .replace("</Accordion.Root>", "</div>")
    .replace(
      "<Accordion.Header className=",
      "<h3 style={{ margin: 0 }} className="
    )
    .replace("</Accordion.Header>", "</h3>")
    .replace(
      "<Accordion.Trigger ",
      // A button has padding and centred words of its own: without these
      // the title sat 6px in from the details under it.
      '<button type="button" aria-expanded={open} onClick={() => setOpen(!open)} style={{ padding: 0, textAlign: "start" }} '
    )
    .replace("</Accordion.Trigger>", "</button>")
    // The panel stays in the page and its row grows from 0 to its own
    // height, so it opens and closes in 220ms; taken out, it only popped.
    .replace(
      "<Accordion.Panel className=",
      '<div {...(open ? {} : ({ inert: "" } as any))} style={{ display: "grid", gridTemplateRows: open ? "1fr" : "0fr", transition: "grid-template-rows 220ms ease" }} className='
    )
    .replace("{details}</Accordion.Panel>", ACCORDION_DETAILS);

/** The component's code with Base UI replaced, or unchanged if it has none. */
export const withoutBaseUi = (tsx: string, cls: string): string => {
  if (tsx.includes("@base-ui/react/select")) {
    return select(tsx, cls);
  }
  if (tsx.includes("@base-ui/react/avatar")) {
    return avatar(tsx, cls);
  }
  if (tsx.includes("@base-ui/react/collapsible")) {
    return panel(tsx);
  }
  if (tsx.includes("@base-ui/react/accordion")) {
    return accordion(tsx);
  }
  return tsx;
};
