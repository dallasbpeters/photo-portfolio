import type React from "react";

export const InputContainer: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => (
  <div className="flex flex-col rounded-geist border border-unfocused-border-color bg-background p-geist">
    {children}
  </div>
);
