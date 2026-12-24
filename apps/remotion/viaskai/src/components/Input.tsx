import type React from "react";
import { useCallback } from "react";

export const Input: React.FC<{
  text: string;
  setText: React.Dispatch<React.SetStateAction<string>>;
  disabled?: boolean;
}> = ({ text, setText, disabled }) => {
  const onChange: React.ChangeEventHandler<HTMLInputElement> = useCallback(
    (e) => {
      setText(e.currentTarget.value);
    },
    [setText]
  );

  return (
    <div className="flex flex-col gap-1">
      <label
        className="font-medium text-foreground text-sm"
        htmlFor="video-text"
      >
        Text
      </label>
      <input
        autoComplete="off"
        className="block w-full rounded-geist border border-unfocused-border-color bg-background p-geist-half text-foreground text-sm leading-[1.7] outline-none transition-colors duration-150 ease-in-out focus:border-focused-border-color"
        disabled={disabled}
        id="video-text"
        name="title"
        onChange={onChange}
        type="search"
        value={text}
      />
    </div>
  );
};
