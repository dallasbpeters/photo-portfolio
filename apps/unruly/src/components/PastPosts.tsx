"use client";
import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useState } from "react";
import { Button } from "@/components/kit/Button";
import { htmlOf } from "./PostEditor";
import "./Desk.css";

/**
 * Past posts, so drafts sound like the person: one card per post, each
 * removable or editable, and an editor to add the next one. Pasted from
 * LinkedIn, a post's styling is dropped and its paragraphs kept. Saved as
 * one text, posts apart by SEPARATOR, as the profile has always kept them.
 */

const SEPARATOR = "\n\n---\n\n";
const SPLIT = /\n{2,}-{3,}\n{2,}/;
const WORDS = /\s+/;
const ENOUGH = 3;
const PLENTY = 5;

export const postsOf = (text: string) =>
  text
    .split(SPLIT)
    .map((p) => p.trim())
    .filter(Boolean);

const wordsIn = (text: string) => text.split(WORDS).filter(Boolean).length;

const PLAIN = StarterKit.configure({
  blockquote: false,
  bold: false,
  bulletList: false,
  code: false,
  codeBlock: false,
  heading: false,
  horizontalRule: false,
  italic: false,
  listItem: false,
  orderedList: false,
  strike: false,
  underline: false,
});

const textOf = (editor: NonNullable<ReturnType<typeof useEditor>>) =>
  editor.getText({ blockSeparator: "\n\n" }).trim();

/** One post being written or changed, in a small TipTap editor. */
function PostBox({
  initial,
  onCancel,
  onSave,
  saveLabel,
}: {
  initial: string;
  onCancel?: () => void;
  onSave: (text: string) => void;
  saveLabel: string;
}) {
  const [empty, setEmpty] = useState(!initial.trim());
  const editor = useEditor({
    content: htmlOf(initial),
    editorProps: {
      attributes: {
        "aria-label": "A past post",
        class: "editor__page past__page",
      },
    },
    extensions: [
      PLAIN,
      Placeholder.configure({
        placeholder:
          "Paste one of your LinkedIn posts here. Its styling is dropped; its paragraphs are kept.",
      }),
    ],
    immediatelyRender: false,
    onUpdate: ({ editor: e }) => setEmpty(!textOf(e)),
  });
  const save = () => {
    if (!editor) {
      return;
    }
    const text = textOf(editor);
    if (text) {
      onSave(text);
      editor.commands.clearContent(true);
    }
  };
  return (
    <div className="past__box">
      <div className="editor">
        <EditorContent editor={editor} />
      </div>
      <div className="actions actions--end">
        {onCancel ? (
          <Button onClick={onCancel} variant="teritiary">
            Cancel
          </Button>
        ) : null}
        <Button disabled={empty} onClick={save} variant="primary">
          {saveLabel}
        </Button>
      </div>
    </div>
  );
}

export function PastPosts({
  onChange,
  value,
}: {
  onChange: (value: string) => void;
  value: string;
}) {
  const posts = postsOf(value);
  const [editing, setEditing] = useState<number | null>(null);
  const write = (next: string[]) => onChange(next.join(SEPARATOR));
  const count = posts.length;
  const progress = (() => {
    if (count >= PLENTY) {
      return `${count} posts. Plenty for drafts to sound like you.`;
    }
    if (count >= ENOUGH) {
      return `${count} of ${PLENTY} posts. Enough to start; more helps.`;
    }
    return `${count} of ${ENOUGH} posts at least.`;
  })();
  return (
    <div className="form past">
      <p className="hint" data-enough={count >= ENOUGH ? "" : undefined}>
        {progress}
      </p>
      {count ? (
        <ol className="past__list">
          {posts.map((post, i) => (
            <li className="past__item" key={post}>
              {editing === i ? (
                <PostBox
                  initial={post}
                  onCancel={() => setEditing(null)}
                  onSave={(text) => {
                    write(posts.map((p, j) => (j === i ? text : p)));
                    setEditing(null);
                  }}
                  saveLabel="Save post"
                />
              ) : (
                <>
                  <p className="past__text">{post}</p>
                  <div className="past__foot">
                    <span className="hint">{wordsIn(post)} words</span>
                    <span className="actions">
                      <Button
                        onClick={() => setEditing(i)}
                        size="small"
                        variant="teritiary"
                      >
                        Edit
                      </Button>
                      <Button
                        onClick={() => write(posts.filter((_, j) => j !== i))}
                        size="small"
                        variant="teritiary"
                      >
                        Remove
                      </Button>
                    </span>
                  </div>
                </>
              )}
            </li>
          ))}
        </ol>
      ) : null}
      {editing === null ? (
        <PostBox
          initial=""
          onSave={(text) => write([...posts, text])}
          saveLabel={count ? "Add another post" : "Add post"}
        />
      ) : null}
    </div>
  );
}
