import type { InputProps, OnPasteFn, PortableTextInputProps } from "sanity";

import { linesToBlocks, plainTextToLines, type PasteLine } from "../../lib/sanity/story-paste";

const BLOCK_TAGS =
  /^(P|DIV|H[1-6]|LI|UL|OL|BLOCKQUOTE|SECTION|ARTICLE|TABLE|TR|TD|TH|HR|PRE|HEADER|FOOTER)$/;

/** Reads pasted HTML (Gmail, Word, Google Docs) line by line, keeping bold, italic, links and lists. */
function htmlToLines(html: string): PasteLine[] {
  const lines: PasteLine[] = [{ spans: [] }];

  function walk(node: Node, format: Omit<PasteLine["spans"][number], "text">, line: PasteLine) {
    if (node.nodeType === Node.TEXT_NODE) {
      lines.at(-1)!.spans.push({ ...format, text: node.textContent ?? "" });
      return;
    }
    if (!(node instanceof HTMLElement) || /^(STYLE|SCRIPT|TITLE|META)$/.test(node.tagName)) return;
    const { tagName, style } = node;
    if (tagName === "BR") {
      lines.push({ ...line, spans: [] });
      return;
    }

    const next = { ...format };
    const weight = style.fontWeight;
    if (weight) next.strong = weight === "bold" || Number(weight) >= 600;
    else if (/^(B|STRONG)$/.test(tagName)) next.strong = true;
    if (style.fontStyle) next.em = style.fontStyle === "italic";
    else if (/^(I|EM)$/.test(tagName)) next.em = true;
    const href = tagName === "A" ? node.getAttribute("href") : null;
    if (href && /^https?:/i.test(href)) next.href = href;

    const isBlock = BLOCK_TAGS.test(tagName);
    const own: PasteLine = { ...line, spans: [] };
    if (/^H[1-6]$/.test(tagName)) own.heading = true;
    if (tagName === "LI") own.list = node.parentElement?.tagName === "OL" ? "number" : "bullet";

    if (isBlock) lines.push({ ...own, spans: [] });
    node.childNodes.forEach((child) => walk(child, next, own));
    if (isBlock) lines.push({ ...line, spans: [] });
  }

  walk(new DOMParser().parseFromString(html, "text/html").body, {}, { spans: [] });
  return lines;
}

const newKey = () => crypto.randomUUID().replaceAll("-", "").slice(0, 12);

const onPaste: OnPasteFn = ({ event }) => {
  const { clipboardData } = event;
  // Copied from another Sanity field: the styles are already right.
  if (clipboardData.types.includes("application/x-portable-text")) return undefined;

  const html = clipboardData.getData("text/html");
  const lines = html ? htmlToLines(html) : plainTextToLines(clipboardData.getData("text/plain"));
  const blocks = linesToBlocks(lines, newKey);
  // A word or a sentence goes inside the current paragraph, as usual.
  return blocks.length > 1 ? { insert: blocks } : undefined;
};

export function StoryInput(props: InputProps) {
  // The schema types an array input loosely; „Povestea" only holds blocks.
  const input = props as PortableTextInputProps;
  return input.renderDefault({ ...input, onPaste });
}
