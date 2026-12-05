import { Fragment } from "react";
import { parseMarkdown, type Inline } from "@/lib/chat/markdown";

function renderInline(inline: Inline[]) {
  return inline.map((part, i) => {
    if (part.type === "code") {
      return (
        <code
          key={i}
          className="rounded bg-surface px-1 py-0.5 font-mono text-[0.9em]"
        >
          {part.text}
        </code>
      );
    }
    if (part.type === "bold") return <strong key={i}>{part.text}</strong>;
    return <Fragment key={i}>{part.text}</Fragment>;
  });
}

/** Renders streamed text; safe to call with half-finished markdown. */
export function Markdown({ text }: { text: string }) {
  const blocks = parseMarkdown(text);
  return (
    <div className="space-y-2 break-words [overflow-wrap:anywhere]">
      {blocks.map((block, i) => {
        if (block.type === "code") {
          return (
            <pre
              key={i}
              tabIndex={0}
              aria-label="Code"
              className="overflow-x-auto rounded-md bg-surface p-3 font-mono text-sm leading-snug"
            >
              <code>{block.text}</code>
            </pre>
          );
        }
        if (block.type === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List
              key={i}
              className={`ml-5 space-y-1 ${block.ordered ? "list-decimal" : "list-disc"}`}
            >
              {block.items.map((item, j) => (
                <li key={j}>{renderInline(item)}</li>
              ))}
            </List>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap">
            {renderInline(block.inline)}
          </p>
        );
      })}
    </div>
  );
}
