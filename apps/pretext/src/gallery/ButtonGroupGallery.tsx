import {
  ButtonGroup,
  ButtonGroupItem,
  ExcludeIcon,
  LinkedFigureIcon,
  ResetIcon,
} from "../kit/ButtonGroup";
import "./ButtonGallery.css";

/** The ButtonGroup "article-actions" variant, with and without dividers. */
export function ButtonGroupGallery() {
  return (
    <section
      aria-labelledby="button-group-gallery-title"
      className="button-gallery"
    >
      <h2 className="button-gallery__title" id="button-group-gallery-title">
        ButtonGroup
      </h2>

      <ul className="button-gallery__grid">
        <li className="button-gallery__cell">
          <ButtonGroup label="Article actions" variant="article-actions">
            <ButtonGroupItem icon={<ExcludeIcon />} tone="danger">
              Exclude Results
            </ButtonGroupItem>
            <ButtonGroupItem icon={<ResetIcon />}>Reset</ButtonGroupItem>
            <ButtonGroupItem icon={<LinkedFigureIcon />}>
              Add Linked Figure
            </ButtonGroupItem>
          </ButtonGroup>
          <span className="button-gallery__label">
            variant="article-actions"
          </span>
        </li>

        <li className="button-gallery__cell">
          <ButtonGroup dividers={false} label="Article actions, no dividers">
            <ButtonGroupItem icon={<ResetIcon />}>Reset</ButtonGroupItem>
            <ButtonGroupItem icon={<LinkedFigureIcon />}>
              Add Linked Figure
            </ButtonGroupItem>
          </ButtonGroup>
          <span className="button-gallery__label">dividers=false</span>
        </li>

        <li className="button-gallery__cell">
          <ButtonGroup label="Article actions, one disabled">
            <ButtonGroupItem icon={<ExcludeIcon />} tone="danger">
              Exclude Results
            </ButtonGroupItem>
            <ButtonGroupItem disabled icon={<ResetIcon />}>
              Reset
            </ButtonGroupItem>
          </ButtonGroup>
          <span className="button-gallery__label">item disabled</span>
        </li>
      </ul>
    </section>
  );
}
