import { offers } from "@/data/offers";
import { brand } from "@/lib/brand";

export type Inline =
  | { type: "text"; value: string }
  | { type: "code"; value: string }
  | { type: "strong"; children: Inline[] }
  | { type: "em"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] };

export type Block =
  | { type: "paragraph"; children: Inline[] }
  | { type: "heading"; children: Inline[] }
  | { type: "list"; ordered: boolean; start: number; items: Inline[][] };

const DASH = "[-\u2010\u2011\u2012\u2013]";
const OFFER_IDS = offers
  .map((offer) => offer.id.replaceAll("-", DASH))
  .join("|");

/** Drops internal offer ids. The prompt has none, so this is a safety net. */
export function cleanReply(raw: string): string {
  return raw
    .replace(
      new RegExp(
        `(\\*\\*|__|\`)(?:${OFFER_IDS})\\1\\s*[-\u2013\u2014:]\\s*`,
        "g",
      ),
      "",
    )
    .replace(
      new RegExp(
        `\\s*[(\\[](?:offer\\s+)?(?:id\\s*[:=]\\s*)?[*_\`]*(?:${OFFER_IDS})[*_\`]*[)\\]](?!\\()`,
        "gi",
      ),
      "",
    )
    .replace(new RegExp(`\\s*\\bid\\s*[:=]\\s*[*_\`]*(?:${OFFER_IDS})\\b[*_\`]*`, "gi"), "")
    .trim();
}

/** Returns a link target that is safe to render, or null. */
export function safeHref(raw: string): string | null {
  const href = raw.trim();
  if (!href || /[\u0000-\u0020\u007f\\]/.test(href)) return null;
  if (href.startsWith("/")) return href.startsWith("//") ? null : href;
  const absolute = href.startsWith(`${brand.domain}/`) ? `https://${href}` : href;
  let url: URL;
  try {
    url = new URL(absolute);
  } catch {
    return null;
  }
  if (url.protocol === "mailto:") return url.href;
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.hostname === brand.domain) {
    return `${url.pathname}${url.search}${url.hash}`.replace(/^\/{2,}/, "/");
  }
  return url.href;
}

const HTML_TAG =
  /<\/?(?:a|b|blockquote|code|div|em|h[1-6]|i|iframe|img|li|ol|p|pre|script|span|strong|style|sub|sup|svg|table|tbody|td|th|thead|tr|u|ul)(?:\s[^<>]*)?\/?>/gi;
const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

function plain(text: string): string {
  return text
    .replace(/\*\*|__|~~/g, "")
    .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity]!);
}

const INLINE = new RegExp(
  [
    /\\([\\`*_{}[\]()#+\-.!|~<>])/, // 1: escaped character
    /`+([^`]+)`+/, // 2: code
    /!?\[([^[\]]*)\]\(\s*<?([^\s()<>]*(?:\([^\s()<>]*\)[^\s()<>]*)*)>?(?:\s+"[^"]*")?\s*\)/, // 3, 4: link
    /<?(https?:\/\/[^\s<>()[\]"'`|*]+)>?/, // 5: bare URL
    /\*\*(?=\S)([\s\S]*?\S)\*\*(?!\*)/, // 6: strong
    /(?<!\w)__(?=\S)([\s\S]*?\S)__(?!\w)/, // 7: strong
    /(?<![\w*])\*(?=[^\s*])([^*]*[^\s*])\*(?![\w*])/, // 8: emphasis
    /(?<!\w)_(?=[^\s_])([^_]*[^\s_])_(?!\w)/, // 9: emphasis
  ]
    .map((part) => part.source)
    .join("|"),
  "g",
);

export function parseInline(source: string): Inline[] {
  const out: Inline[] = [];
  const pushText = (value: string) => {
    if (!value) return;
    const last = out.at(-1);
    if (last?.type === "text") last.value += value;
    else out.push({ type: "text", value });
  };

  let index = 0;
  for (const match of source.matchAll(INLINE)) {
    pushText(plain(source.slice(index, match.index)));
    index = match.index + match[0].length;
    const [whole, escaped, code, label, target, url, bold, bold2, em, em2] = match;

    if (escaped !== undefined) pushText(escaped);
    else if (code !== undefined) out.push({ type: "code", value: code.trim() });
    else if (label !== undefined) {
      const href = whole.startsWith("!") ? null : safeHref(target ?? "");
      const children = parseInline(label);
      if (href && children.length) {
        out.push({ type: "link", href, children: flattenLinks(children) });
      } else {
        for (const child of children) {
          if (child.type === "text") pushText(child.value);
          else out.push(child);
        }
      }
    } else if (url !== undefined) {
      const trimmed = url.replace(/[.,;:!?_~]+$/, "");
      const href = safeHref(trimmed);
      const text = trimmed.replace(/^https?:\/\//, "").replace(/\/$/, "");
      if (href) {
        out.push({ type: "link", href, children: [{ type: "text", value: text }] });
      } else pushText(trimmed);
      pushText(plain(url.slice(trimmed.length)));
    } else if (bold !== undefined || bold2 !== undefined) {
      out.push({ type: "strong", children: parseInline((bold ?? bold2)!) });
    } else {
      out.push({ type: "em", children: parseInline((em ?? em2)!) });
    }
  }
  pushText(plain(source.slice(index)));
  return out;
}

function flattenLinks(nodes: Inline[]): Inline[] {
  return nodes.flatMap((node) =>
    node.type === "link" ? flattenLinks(node.children) : [node],
  );
}

function tableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim());
}

const TABLE_RULE = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const LIST_ITEM = /^\s*(?:([-*+•])|(\d{1,3})[.)])\s+(.*)$/;

/**
 * Parses the Markdown a chat model tends to write into plain data. Nothing here
 * yields HTML; the component turns each node into a React element.
 */
export function parseReply(raw: string): Block[] {
  const lines = raw
    .replace(/\r\n?/g, "\n")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(HTML_TAG, "")
    .split("\n");
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; start: number; items: string[] } | null = null;

  const flush = () => {
    if (paragraph.length) {
      const children = parseInline(paragraph.join(" "));
      if (children.length) blocks.push({ type: "paragraph", children });
    }
    if (list) {
      const items = list.items.map(parseInline).filter((item) => item.length);
      if (items.length) {
        blocks.push({ type: "list", ordered: list.ordered, start: list.start, items });
      }
    }
    paragraph = [];
    list = null;
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!.replace(/^\s*(?:>\s?)+/, "");
    const text = line.trim();

    if (/^(?:```|~~~)/.test(text)) {
      flush();
      continue;
    }
    if (!text) {
      const next = lines[i + 1];
      if (!list || !next || !LIST_ITEM.test(next)) flush();
      continue;
    }
    if (/^(?:-{3,}|\*{3,}|_{3,}|(?:- ){2,}-|(?:\* ){2,}\*)$/.test(text)) {
      flush();
      continue;
    }

    const next = lines[i + 1];
    if (text.includes("|") && next?.includes("-") && TABLE_RULE.test(next)) {
      flush();
      const header = tableCells(text);
      const items: Inline[][] = [];
      i += 1;
      while (lines[i + 1]?.includes("|")) {
        i += 1;
        const cells = tableCells(lines[i]!);
        const rest = cells
          .slice(1)
          .map((cell, column) => {
            const name = header[column + 1];
            return cell && name && cells.length > 2 ? `${name}: ${cell}` : cell;
          })
          .filter(Boolean)
          .join("; ");
        const row = parseInline(
          [cells[0], rest].filter(Boolean).join(" — "),
        );
        if (row.length) items.push(row);
      }
      if (items.length) {
        blocks.push({ type: "list", ordered: false, start: 1, items });
      }
      continue;
    }

    const heading = /^#{1,6}\s+(.*?)\s*#*$/.exec(text);
    if (heading) {
      flush();
      const children = parseInline(heading[1]!);
      if (children.length) blocks.push({ type: "heading", children });
      continue;
    }

    const item = LIST_ITEM.exec(line);
    if (item) {
      const ordered = item[2] !== undefined;
      const nested = /^\s{2,}/.test(line) && list !== null;
      if (paragraph.length || (list && list.ordered !== ordered && !nested)) flush();
      list ??= { ordered, start: ordered ? Number(item[2]) : 1, items: [] };
      if (nested && list.ordered !== ordered) {
        const parent = list.items[list.items.length - 1]!;
        list.items[list.items.length - 1] =
          `${parent}${/:\**$/.test(parent) ? "" : ";"} ${item[3]}`;
      } else list.items.push(item[3]!);
      continue;
    }
    if (list && /^\s/.test(line)) {
      list.items[list.items.length - 1] += ` ${text}`;
      continue;
    }
    if (list) flush();
    paragraph.push(text);
  }
  flush();
  return blocks;
}
