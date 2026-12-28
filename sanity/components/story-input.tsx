import { useCallback, useState } from "react";
import type { BlockStyleProps, InputProps, OnPasteFn, PortableTextInputProps } from "sanity";

import {
  linesToBlocks,
  plainTextToLines,
  reportOf,
  type PasteLine,
  type PasteReport,
} from "../../lib/sanity/story-paste";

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

type PasteEvent = Parameters<OnPasteFn>[0]["event"];

function readPaste({ clipboardData }: PasteEvent) {
  // Copied from another Sanity field: the styles are already right.
  if (clipboardData.types.includes("application/x-portable-text")) return undefined;

  const html = clipboardData.getData("text/html");
  const lines = html ? htmlToLines(html) : plainTextToLines(clipboardData.getData("text/plain"));
  const blocks = linesToBlocks(lines, newKey);
  // A word or a sentence goes inside the current paragraph, as usual.
  return blocks.length > 1 ? blocks : undefined;
}

function PasteSummary({ report, onClose }: { report: PasteReport; onClose: () => void }) {
  const { subtitles, doubtful } = report;
  const clean = subtitles.length > 0 && doubtful.length === 0;
  const total = subtitles.length;
  // Romanian needs „de" from 20 up: 19 subtitluri, 20 de subtitluri, 101 subtitluri.
  const de = total % 100 === 0 || total % 100 >= 20 ? "de " : "";
  const count = total === 1 ? "1 subtitlu marcat" : `${total} ${de}subtitluri marcate`;

  return (
    <div
      role="status"
      style={{
        marginBottom: 12,
        padding: "12px 16px",
        border: "1px solid var(--card-border-color, currentColor)",
        borderLeft: `4px solid ${clean ? "#2e9e5b" : "#d98e04"}`,
        borderRadius: 4,
        color: "var(--card-fg-color, inherit)",
        fontFamily: "inherit",
        fontSize: 14,
        lineHeight: 1.5,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
        <strong>
          {subtitles.length === 0
            ? "Text lipit, dar nu am găsit niciun subtitlu"
            : `${clean ? "Gata" : "Text lipit"}: ${count} automat`}
        </strong>
        <button
          type="button"
          onClick={onClose}
          style={{
            border: 0,
            padding: 0,
            background: "none",
            color: "inherit",
            font: "inherit",
            textDecoration: "underline",
            cursor: "pointer",
          }}
        >
          Închide
        </button>
      </div>

      {doubtful.length > 0 && (
        <>
          <p style={{ margin: "8px 0 4px" }}>
            Verifică rândurile de mai jos. Au rămas paragrafe, dar ar putea fi subtitluri:
          </p>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            {doubtful.map((row, index) => (
              <li key={index}>
                „{row.text}” ({row.under ? `sub „${row.under}”` : "la începutul textului"})
              </li>
            ))}
          </ul>
        </>
      )}

      {subtitles.length > 0 && (
        <details style={{ marginTop: 8 }}>
          <summary style={{ cursor: "pointer" }}>Vezi subtitlurile marcate</summary>
          <ol style={{ margin: "4px 0 0", paddingLeft: 28 }}>
            {subtitles.map((text, index) => (
              <li key={index}>{text}</li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

/** Without this the editor draws a subtitle exactly like a paragraph. */
export function SubtitleStyle({ children }: Pick<BlockStyleProps, "children">) {
  return <span style={{ fontSize: "1.35em", fontWeight: 700, lineHeight: 1.3 }}>{children}</span>;
}

export function StoryInput(props: InputProps) {
  // The schema types an array input loosely; „Povestea" only holds blocks.
  const input = props as PortableTextInputProps;
  const [report, setReport] = useState<PasteReport | null>(null);

  // Must stay the same function between renders: a new one re-renders the text while
  // the mouse is down and sends the cursor back to where it was.
  const onPaste = useCallback<OnPasteFn>(({ event }) => {
    const blocks = readPaste(event);
    if (!blocks) return undefined;
    setReport(reportOf(blocks));
    return { insert: blocks };
  }, []);

  return (
    <>
      {report && <PasteSummary report={report} onClose={() => setReport(null)} />}
      {input.renderDefault({ ...input, onPaste })}
    </>
  );
}
