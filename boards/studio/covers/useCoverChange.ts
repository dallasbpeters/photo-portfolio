import { useState } from "react";
import {
  type CoverModel,
  changerFor,
  coverModel,
  referencesFor,
} from "../../../config/coverModels";
import type { CoverSize } from "../../../config/coverScene";
import type { CoverAnswer, CoverAsk } from "../../../services/coverService";
import { sizeOfCover } from "./coverFiles";
import type { MadeCover } from "./madeCovers";
import { type NamedReference, wordsToSend } from "./mentions";

/**
 * A change to a cover that was made: which one, what should be different, and
 * pictures for the change to go by. All of it is apart from what the prompt
 * holds for new covers, which waits until the change is sent or called off.
 */

/** The picture inside a cover with words, where that is what changes. */
export interface PictureInside {
  /** Puts the new picture where the old one was. */
  finish: (answer: CoverAnswer) => Promise<MadeCover>;
  /** What the model has to keep to, for it to fit there. */
  note: string;
  /** The address to send: the picture, as the model should see it. */
  picture: () => Promise<string>;
  /** The size it is drawn at. */
  size: CoverSize;
}

type Sent = Pick<CoverAsk, "exact" | "idea" | "references">;

/** A change with pictures and no words still has to say what they are for. */
const WITHOUT_WORDS = {
  style: "Draw it the way the attached reference is drawn",
  subject: "Work in what the attached reference shows",
};

/**
 * What the model is told. It is sent the cover as picture 1 where it can
 * change one. Where it can't, it draws the scene again with the change in
 * the words, so the references are all it is sent.
 */
export const changeToSend = (
  cover: Pick<MadeCover, "asked" | "scene">,
  model: CoverModel,
  text: string,
  references: readonly NamedReference[]
): Sent => {
  const sending = referencesFor(model, references);
  const seesCover = model.references === "any";
  const [first] = sending;
  const words = wordsToSend(text, references, [
    ...(seesCover ? [{ url: "", use: "style" as const }] : []),
    ...sending,
  ]);
  const plain = sending.map(({ url, use }) => ({ url, use }));
  if (seesCover) {
    return {
      idea: words || (first ? WITHOUT_WORDS[first.use] : ""),
      references: plain,
    };
  }
  const scene = cover.scene || cover.asked;
  return {
    exact: true,
    idea: words ? `${scene}\n\nDrawn with this change: ${words}` : scene,
    references: plain,
  };
};

export const useCoverChange = (barModel: CoverModel) => {
  const [cover, setCover] = useState<MadeCover | null>(null);
  const [text, setText] = useState("");
  const [references, setReferences] = useState<NamedReference[]>([]);
  const [switched, setSwitched] = useState(false);

  /** The one that drew it. A theme's picture has to be changed in place. */
  const own = cover?.design ? changerFor(barModel) : coverModel(cover?.model);
  const other = changerFor(own);
  const model = switched ? other : own;
  /** How many pictures the model is sent, each of which adds to the price. */
  const pictures =
    referencesFor(model, references).length +
    (model.references === "any" ? 1 : 0);

  return {
    cover,
    model,
    /** The model to use for pictures this one can't take, if there is one. */
    other: other === model ? null : other,
    pictures,
    references,
    setReferences,
    setText,
    size: cover ? sizeOfCover(cover) : null,
    start: (next: MadeCover | null) => {
      setCover(next);
      setText("");
      setReferences([]);
      setSwitched(false);
    },
    switchModel: () => setSwitched(true),
    text,
  };
};
