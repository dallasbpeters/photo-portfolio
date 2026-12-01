import ImageUpload01Icon from "@hugeicons-pro/core-stroke-sharp/ImageUpload01Icon";
import { useId, useRef, useState } from "react";
import { Avatar } from "../kit/Avatar";
import { Button } from "../kit/Button";
import { Text } from "../kit/Text";
import { AppIcon } from "./AppIcon";
import { initialsOf, readProfilePicture } from "./profilePicture";
import "./ProfilePictureField.css";

/** Optional profile picture: a preview, Choose picture, and Remove. */
export function ProfilePictureField({
  image,
  name,
  onChange,
}: {
  image: string;
  name: string;
  onChange: (image: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const [problem, setProblem] = useState("");
  return (
    <fieldset aria-labelledby={labelId} className="profile-picture">
      <Avatar
        alt={name || "Your picture"}
        className="profile-picture__avatar"
        initials={initialsOf(name)}
        src={image || undefined}
      />
      <div className="profile-picture__body">
        <Text id={labelId} variant="label">
          Profile picture (optional)
        </Text>
        <Text variant="small">Without one, your initials are shown.</Text>
        <div className="profile-picture__actions">
          <Button
            leadingIcon={<AppIcon icon={ImageUpload01Icon} />}
            onClick={() => inputRef.current?.click()}
            variant="ghost"
          >
            {image ? "Change picture" : "Choose picture"}
          </Button>
          {image ? (
            <Button onClick={() => onChange("")} variant="no-border-text">
              Remove
            </Button>
          ) : null}
        </div>
        {problem ? (
          <Text role="alert" variant="small">
            {problem}
          </Text>
        ) : null}
      </div>
      <input
        accept="image/png,image/jpeg,image/webp"
        className="profile-picture__input"
        onChange={async (event) => {
          const [file] = event.target.files ?? [];
          event.target.value = "";
          if (!file) {
            return;
          }
          try {
            onChange(await readProfilePicture(file));
            setProblem("");
          } catch (error) {
            setProblem((error as Error).message);
          }
        }}
        ref={inputRef}
        tabIndex={-1}
        type="file"
      />
    </fieldset>
  );
}
