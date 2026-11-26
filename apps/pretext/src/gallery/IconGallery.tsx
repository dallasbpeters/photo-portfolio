import { HugeiconsIcon } from "@hugeicons/react";
import AiSparklesIcon from "@hugeicons-pro/core-stroke-sharp/AiSparklesIcon";
import Book02Icon from "@hugeicons-pro/core-stroke-sharp/Book02Icon";
import FolderOpenDotIcon from "@hugeicons-pro/core-stroke-sharp/FolderOpenDotIcon";
import { Icon } from "../kit/Icon";
import "./StatusGallery.css";

/** The Brand Icon frame around a few glyphs, decorative and named. */
export function IconGallery() {
  return (
    <section aria-labelledby="icon-gallery-title" className="status-gallery">
      <h2 className="status-gallery__title" id="icon-gallery-title">
        Icon
      </h2>

      <ul className="status-gallery__grid">
        <li className="status-gallery__cell">
          <Icon>
            <HugeiconsIcon icon={AiSparklesIcon} size={20} />
          </Icon>
          <span className="status-gallery__label">
            variant="brand-icon", decorative
          </span>
        </li>
        <li className="status-gallery__cell">
          <Icon label="User manual">
            <HugeiconsIcon icon={Book02Icon} size={20} />
          </Icon>
          <span className="status-gallery__label">label="User manual"</span>
        </li>
        <li className="status-gallery__cell">
          <Icon label="Pretext">
            <img
              alt=""
              height={21}
              src="/brand/kit-logo-on-light.svg"
              width={80}
            />
          </Icon>
          <span className="status-gallery__label">brand mark</span>
        </li>
        <li className="status-gallery__cell">
          <Icon>
            <HugeiconsIcon icon={FolderOpenDotIcon} size={24} />
          </Icon>
          <span className="status-gallery__label">24px glyph</span>
        </li>
      </ul>
    </section>
  );
}
