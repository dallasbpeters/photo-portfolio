// biome-ignore-all lint/suspicious/noBitwiseOperators: a zip's checksum is made of them.
/**
 * The site content as files someone can build from: spreadsheet, CSV, JSON
 * and Markdown.
 *
 * These run in two places. The generator and the tests import them, and the
 * download buttons on the docs page carry their source (see widget.mjs), since
 * Mintlify can't serve a file from a site that needs a login. So each one may
 * only use the others and plain browser JavaScript, and holds no comments:
 * Mintlify moves a comment out of a widget when it deploys, and the page then
 * shows a parsing error.
 */

export const labelOf = (key) => {
  const words = key.replace(/([A-Z])/g, " $1").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const textOf = (value) =>
  Array.isArray(value) ? value.join("\n") : String(value);

/** One row for each piece of text: page, path, section, item, field, text. */
export const rowsOf = (pages) => {
  const rows = [];
  for (const page of pages) {
    const add = (section, item, fields) => {
      for (const [key, value] of Object.entries(fields ?? {})) {
        rows.push([
          page.name,
          page.path,
          section,
          item,
          labelOf(key),
          textOf(value),
        ]);
      }
    };
    for (const section of page.sections) {
      add(section.name, "", section.fields);
      (section.items ?? []).forEach((item, index) => {
        add(section.name, String(index + 1), item);
      });
    }
    add("Search and sharing", "", page.seo);
  }
  return rows;
};

export const HEADER = ["Page", "Path", "Section", "Item", "Field", "Text"];

export const toCsv = (content) => {
  const cell = (text) =>
    ['"', ",", "\n"].some((mark) => text.includes(mark))
      ? `"${text.replaceAll('"', '""')}"`
      : text;
  const lines = [HEADER, ...rowsOf(content.pages)].map((row) =>
    row.map(cell).join(",")
  );
  return `\uFEFF${lines.join("\r\n")}\r\n`;
};

export const toMarkdown = (content) => {
  const out = [];
  const add = (fields, indent) => {
    for (const [key, value] of Object.entries(fields ?? {})) {
      const text = Array.isArray(value)
        ? value.map((point) => `\n${indent}  - ${point}`).join("")
        : ` ${value.replaceAll("\n", `\n${indent}  `)}`;
      out.push(`${indent}- **${labelOf(key)}:**${text}`);
    }
  };
  for (const page of content.pages) {
    out.push(`# ${page.name}`, "", `Path: ${page.path}`, "");
    for (const section of page.sections) {
      out.push(`## ${section.name}`, "");
      add(section.fields, "");
      (section.items ?? []).forEach((item, index) => {
        out.push(`- **Item ${index + 1}**`);
        add(item, "  ");
      });
      out.push("");
    }
    if (page.seo) {
      out.push("## Search and sharing", "");
      add(page.seo, "");
      out.push("");
    }
  }
  return `${out.join("\n").trim()}\n`;
};

/** A zip with nothing compressed: each file, then the list of them. */
export const zipOf = (files) => {
  const bytes = (values) => {
    const size = values.reduce((sum, [width]) => sum + width, 0);
    const view = new DataView(new ArrayBuffer(size));
    let at = 0;
    for (const [width, value] of values) {
      view[width === 4 ? "setUint32" : "setUint16"](at, value, true);
      at += width;
    }
    return new Uint8Array(view.buffer);
  };
  const checksum = (data) => {
    let crc = -1;
    for (const byte of data) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit += 1) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xed_b8_83_20 : 0);
      }
    }
    return ~crc >>> 0;
  };
  const parts = [];
  const list = [];
  let offset = 0;
  let listSize = 0;
  for (const [name, text] of files) {
    const path = new TextEncoder().encode(name);
    const data = new TextEncoder().encode(text);
    const about = [
      [2, 20],
      [2, 2048],
      [2, 0],
      [2, 0],
      [2, 23_585],
      [4, checksum(data)],
      [4, data.length],
      [4, data.length],
      [2, path.length],
      [2, 0],
    ];
    const head = bytes([[4, 0x04_03_4b_50], ...about]);
    const entry = bytes([
      [4, 0x02_01_4b_50],
      [2, 20],
      ...about,
      [2, 0],
      [2, 0],
      [2, 0],
      [4, 0],
      [4, offset],
    ]);
    parts.push(head, path, data);
    list.push(entry, path);
    offset += head.length + path.length + data.length;
    listSize += entry.length + path.length;
  }
  const end = bytes([
    [4, 0x06_05_4b_50],
    [2, 0],
    [2, 0],
    [2, files.length],
    [2, files.length],
    [4, listSize],
    [4, offset],
    [2, 0],
  ]);
  return [...parts, ...list, end];
};

/** The parts of an .xlsx: a sheet with all the copy, then one per group. */
export const toXlsx = (content) => {
  const safe = (text) =>
    text
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const groups = [...new Set(content.pages.map((page) => page.group))];
  const sheets = [
    ["All copy", content.pages],
    ...groups.map((group) => [
      group,
      content.pages.filter((page) => page.group === group),
    ]),
  ];
  const start = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const office =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const packages = "http://schemas.openxmlformats.org/package/2006";
  const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const sheet = (pages) => {
    const rows = [HEADER, ...rowsOf(pages)].map((row, index) => {
      const cells = row.map(
        (text) =>
          `<c t="inlineStr" s="${index ? 1 : 2}"><is><t xml:space="preserve">${safe(text)}</t></is></c>`
      );
      return `<row>${cells.join("")}</row>`;
    });
    const widths = [28, 30, 22, 8, 18, 90].map(
      (width, index) =>
        `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`
    );
    return `${start}<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.join("")}</cols><sheetData>${rows.join("")}</sheetData></worksheet>`;
  };
  return zipOf([
    [
      "[Content_Types].xml",
      `${start}<Types xmlns="${packages}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}styles+xml"/>${sheets.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="${type}worksheet+xml"/>`).join("")}</Types>`,
    ],
    [
      "_rels/.rels",
      `${start}<Relationships xmlns="${packages}/relationships"><Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ],
    [
      "xl/workbook.xml",
      `${start}<workbook xmlns="${main}" xmlns:r="${office}"><sheets>${sheets.map(([name], index) => `<sheet name="${safe(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join("")}</sheets></workbook>`,
    ],
    [
      "xl/_rels/workbook.xml.rels",
      `${start}<Relationships xmlns="${packages}/relationships">${sheets.map((_, index) => `<Relationship Id="rId${index + 1}" Type="${office}/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="${office}/styles" Target="styles.xml"/></Relationships>`,
    ],
    [
      "xl/styles.xml",
      `${start}<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf xfId="0" fontId="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    ],
    ...sheets.map(([, pages], index) => [
      `xl/worksheets/sheet${index + 1}.xml`,
      sheet(pages),
    ]),
  ]);
};
