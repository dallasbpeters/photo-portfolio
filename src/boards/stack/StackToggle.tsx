import { Button } from "@/components/ui/button";

/** A pressed-or-not choice in the auto-layout panel. */
export function Toggle({
  children,
  label,
  onClick,
  pressed,
}: {
  children: string;
  label?: string;
  onClick: () => void;
  pressed: boolean;
}) {
  return (
    <Button
      aria-pressed={pressed}
      onClick={onClick}
      size="xs"
      title={label}
      type="button"
      variant={pressed ? "selected" : "ghost"}
    >
      {children}
    </Button>
  );
}
