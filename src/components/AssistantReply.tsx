import { parseReply, type Inline } from "@/lib/assistant-reply";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";

const linkClass = "!text-accent !underline underline-offset-4 break-words";

function renderInline(nodes: Inline[]): ReactNode[] {
  return nodes.map((node, index) => {
    switch (node.type) {
      case "text":
        return node.value;
      case "code":
        return (
          <code key={index} className="break-words text-[0.95em]">
            {node.value}
          </code>
        );
      case "strong":
        return (
          <strong key={index} className="font-semibold">
            {renderInline(node.children)}
          </strong>
        );
      case "em":
        return <em key={index}>{renderInline(node.children)}</em>;
      case "link":
        return node.href.startsWith("/") ? (
          <Link key={index} href={node.href} className={linkClass}>
            {renderInline(node.children)}
          </Link>
        ) : (
          <a
            key={index}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className={linkClass}
          >
            {renderInline(node.children)}
          </a>
        );
    }
  });
}

export function AssistantReply({ text }: { text: string }) {
  const blocks = useMemo(() => parseReply(text), [text]);
  return (
    <div className="space-y-2 break-words">
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          return (
            <p key={index} className="font-semibold">
              {renderInline(block.children)}
            </p>
          );
        }
        if (block.type === "paragraph") {
          return <p key={index}>{renderInline(block.children)}</p>;
        }
        const items = block.items.map((item, row) => (
          <li key={row}>{renderInline(item)}</li>
        ));
        return block.ordered ? (
          <ol key={index} start={block.start} className="list-decimal space-y-1 pl-5">
            {items}
          </ol>
        ) : (
          <ul key={index} className="list-disc space-y-1 pl-5">
            {items}
          </ul>
        );
      })}
    </div>
  );
}
