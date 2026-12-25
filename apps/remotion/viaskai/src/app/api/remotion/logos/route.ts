import { NextResponse } from "next/server";
import { fitLogo } from "../../../../remotion/MyComp/film/scripts/fitLogo.mjs";
import { remotionAuthOrigin } from "../../../../lib/remotionSession";

interface KitLogo {
  id?: unknown;
  label?: unknown;
  url?: unknown;
}

const responseOf = (logos: KitLogo[]) =>
  Promise.all(
    logos.map(async (logo, index) => {
      if (
        typeof logo.url !== "string" ||
        !/\.svg(?:$|[?#])/i.test(logo.url)
      ) {
        return null;
      }
      try {
        const response = await fetch(logo.url, { cache: "no-store" });
        if (!response.ok) return null;
        const svg = await response.text();
        fitLogo(svg);
      const label =
        typeof logo.label === "string" ? logo.label : `Logo ${index + 1}`;
        return {
          id:
            typeof logo.id === "string"
              ? logo.id
            : `${index}-${encodeURIComponent(label)}`,
        label,
          svg,
        };
      } catch {
        return null;
      }
    })
  );

export async function GET() {
  try {
    const response = await fetch(
      `${remotionAuthOrigin()}/api/brand-kits?guide=viaskai`,
      { next: { revalidate: 60 } }
    );
    if (!response.ok) {
      return NextResponse.json(
        { error: "Could not load logos from the brand kit" },
        { status: 502 }
      );
    }
    const body = (await response.json()) as {
      resolvedDoc?: { logos?: KitLogo[] };
    };
    const options = (await responseOf(body.resolvedDoc?.logos ?? [])).filter(
      (option): option is NonNullable<typeof option> => option !== null
    );
    return NextResponse.json({ options });
  } catch {
    return NextResponse.json(
      { error: "Could not load logos from the brand kit" },
      { status: 502 }
    );
  }
}
