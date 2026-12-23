import { createElement, type ReactNode } from "react";
import {
  type RichCommentNode,
  richCommentDocument,
} from "../../../config/richComment";

const mark = (
  markedContent: ReactNode,
  node: NonNullable<RichCommentNode["marks"]>[number],
  key: string
) => {
  if (node.type === "bold") {
    return createElement("strong", { key }, markedContent);
  }
  if (node.type === "italic") {
    return createElement("em", { key }, markedContent);
  }
  if (node.type === "strike") {
    return createElement("s", { key }, markedContent);
  }
  if (node.type === "code") {
    return createElement("code", { key }, markedContent);
  }
  if (node.type === "link" && node.attrs?.href) {
    return createElement(
      "a",
      {
        href: node.attrs.href,
        key,
        rel: "noopener noreferrer",
        target: "_blank",
      },
      markedContent
    );
  }
  return markedContent;
};

const renderNode = (node: RichCommentNode, key: string): ReactNode => {
  if (node.type === "text") {
    return (node.marks ?? []).reduce<ReactNode>(
      (markedContent, current, index) =>
        mark(markedContent, current, `${key}-mark-${index}`),
      node.text ?? ""
    );
  }
  if (node.type === "image" && node.attrs?.src) {
    return (
      // Comment images can come from any external URL; their intrinsic dimensions are unknown.
      // biome-ignore lint/correctness/useImageSize: the image size is unknown until its URL loads
      <img
        alt={node.attrs.alt ?? "Comment image"}
        className="comment-body__image"
        key={key}
        loading="lazy"
        src={node.attrs.src}
      />
    );
  }
  if (node.type === "hardBreak") {
    return <br key={key} />;
  }
  if (node.type === "horizontalRule") {
    return <hr key={key} />;
  }
  const tags: Record<string, string> = {
    blockquote: "blockquote",
    bulletList: "ul",
    doc: "div",
    heading: "h3",
    listItem: "li",
    orderedList: "ol",
    paragraph: "p",
  };
  const tag = tags[node.type];
  if (!tag) {
    return null;
  }
  const children = (node.content ?? []).map((child, index) =>
    renderNode(child, `${key}-${index}`)
  );
  return createElement(tag, { key }, children);
};

export function CommentBody({
  body,
  className,
}: {
  body: string;
  className?: string;
}) {
  const document = richCommentDocument(body);
  if (!document) {
    return (
      <p
        className={
          className ? `${className} comment-body__plain` : "comment-body__plain"
        }
      >
        {body}
      </p>
    );
  }
  return (
    <div className={className ? `comment-body ${className}` : "comment-body"}>
      {(document.content ?? []).map((node, index) =>
        renderNode(node, `${node.type}-${index}`)
      )}
    </div>
  );
}
