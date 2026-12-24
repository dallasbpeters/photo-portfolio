import type React from "react";

export const AlignEnd: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <div className={`self-end ${className ?? ""}`}>{children}</div>
);
