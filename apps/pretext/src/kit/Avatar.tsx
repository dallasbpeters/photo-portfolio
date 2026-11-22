import { Avatar as BaseAvatar } from "@base-ui/react/avatar";
import "./Avatar.css";

/** Every avatar variant the brand-kit doc has. */
export const AVATAR_VARIANTS = ["primary"] as const;
export type AvatarVariant = (typeof AVATAR_VARIANTS)[number];

export interface AvatarProps {
  /** Accessible name, usually the person's name. Falls back to `initials`. */
  alt?: string;
  className?: string;
  /** Shown while the image loads, if it fails, or when there is no `src`. */
  initials?: string;
  src?: string;
  variant?: AvatarVariant;
}

/** Round avatar from the brand kit: a photo, or initials on brand blue. */
export function Avatar({
  alt,
  className,
  initials = "",
  src,
  variant = "primary",
}: AvatarProps) {
  const name = alt || initials || "Avatar";
  return (
    <BaseAvatar.Root
      aria-label={name}
      className={["avatar", `avatar--${variant}`, className]
        .filter(Boolean)
        .join(" ")}
      role="img"
    >
      {src ? (
        <BaseAvatar.Image alt="" className="avatar__image" src={src} />
      ) : null}
      <BaseAvatar.Fallback aria-hidden="true" className="avatar__fallback">
        {initials || "?"}
      </BaseAvatar.Fallback>
    </BaseAvatar.Root>
  );
}
