import { liveKitLogos } from "@/lib/brandKit";
import type { LogoRole } from "@/lib/kitCss";
import { SavedKitLogo } from "./SavedKitLogo";

/**
 * The kit's logo as it is now: read from the kit (a minute at most behind
 * it), by its job: the main logo, the one for a light ground, the avatar or
 * the icon. When the kit can't be read, the main logo saved with the last
 * build (SavedKitLogo, written by scripts/sync-kit.ts).
 */
export async function KitLogo({
  className,
  role = "main",
}: {
  className?: string;
  role?: LogoRole;
}) {
  const logos = await liveKitLogos();
  const url = logos[role] ?? logos.main;
  if (!url) {
    return <SavedKitLogo className={className} />;
  }
  const square = role === "avatar" || role === "icon";
  return (
    <img
      alt="Unruly Authors"
      className={className}
      height={square ? 1080 : 557}
      src={url}
      width={1080}
    />
  );
}
