import { Badge, type BadgeProps } from "./Badge";

export function BadgeInfo(props: Omit<BadgeProps, "variant">) {
  return <Badge {...props} variant="info" />;
}
