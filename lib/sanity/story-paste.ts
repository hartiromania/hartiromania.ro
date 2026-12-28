// Turns text pasted into „Povestea" into Portable Text and marks the subtitles by itself.
// Pure logic, no DOM: reading the clipboard happens in sanity/components/story-input.tsx.

export interface PasteSpan {
  text: string;
  strong?: boolean;
  em?: boolean;
  href?: string;
}

export interface PasteLine {
  spans: PasteSpan[];
  list?: "bullet" | "number";
  /** The source marked it as a heading (h1–h6). */
  heading?: boolean;
}

const SUBTITLE_MAX = 100;
// A sentence or an enumeration ends like this, even inside closing quotes or brackets.
const SENTENCE_END = /[.!;:,…]["”»’')\]]*$/;

const lineText = (line: PasteLine) => line.spans.map((span) => span.text).join("");

/** A short line without a final full stop, with content below it, reads as a subtitle. */
function isSubtitle(line: PasteLine, next: PasteLine | undefined): boolean {
  if (line.list) return false;
  if (line.heading) return true;
  // „Citiți aici” and the like: a link on its own row, not a subtitle.
  if (line.spans.every((span) => span.href || !span.text.trim())) return false;
  const text = lineText(line);
  return (
    next !== undefined &&
    text.length <= SUBTITLE_MAX &&
    /^(?:["„“«(]|,,)?[\p{Lu}\d]/u.test(text) &&
    !SENTENCE_END.test(text)
  );
}

const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;

export function plainTextToLines(text: string): PasteLine[] {
  const rows = text.split(/\r?\n/).filter((row) => row.trim());
  return rows.map((row, index) => {
    const bullet = row.match(/^\s*[*•–-]\s+(.*)$/);
    if (bullet) return { spans: [{ text: bullet[1] }], list: "bullet" };
    const number = row.match(NUMBERED);
    // Numbered rows in a run are a list; one with a paragraph around it is a numbered subtitle.
    const inRun = [rows[index - 1], rows[index + 1]].some((near) => near && NUMBERED.test(near));
    if (number && inRun) return { spans: [{ text: number[1] }], list: "number" };
    return { spans: [{ text: row }] };
  });
}

/** Collapses whitespace across the spans of a line and drops the empty ones. */
function tidy(line: PasteLine): PasteLine {
  const spans: PasteSpan[] = [];
  for (const span of line.spans) {
    let text = span.text.replace(/\s+/g, " ");
    const previous = spans.at(-1);
    if (!previous || previous.text.endsWith(" ")) text = text.trimStart();
    if (text) spans.push({ ...span, text });
  }
  const last = spans.at(-1);
  if (last) last.text = last.text.trimEnd();
  return { ...line, spans: spans.filter((span) => span.text) };
}

export function linesToBlocks(input: PasteLine[], newKey: () => string) {
  const lines = input.map(tidy).filter((line) => line.spans.length > 0);

  return lines.map((line, index) => {
    const subtitle = isSubtitle(line, lines[index + 1]);
    const markDefs: { _key: string; _type: "link"; href: string }[] = [];
    const children = line.spans.map((span) => {
      const marks: string[] = [];
      // The subtitle style is already bold.
      if (span.strong && !subtitle) marks.push("strong");
      if (span.em) marks.push("em");
      if (span.href) {
        const _key = newKey();
        markDefs.push({ _key, _type: "link", href: span.href });
        marks.push(_key);
      }
      return { _key: newKey(), _type: "span", text: span.text, marks };
    });
    return {
      _key: newKey(),
      _type: "block",
      style: subtitle ? "subtitlu" : "normal",
      ...(line.list && { listItem: line.list, level: 1 }),
      markDefs,
      children,
    };
  });
}

export interface PasteReport {
  subtitles: string[];
  /** Rows left as text that could still be subtitles, with the subtitle they sit under. */
  doubtful: { text: string; under?: string }[];
}

const DOUBTFUL_LONG = 160;

/** What the paste did, so the editor can say what was marked and what is worth a look. */
export function reportOf(blocks: ReturnType<typeof linesToBlocks>): PasteReport {
  const report: PasteReport = { subtitles: [], doubtful: [] };
  blocks.forEach((block, index) => {
    const text = block.children.map((child) => child.text).join("");
    if (block.style === "subtitlu") {
      report.subtitles.push(text);
      return;
    }
    const isLink = block.markDefs.length > 0 && block.children.every((child) => child.marks.length);
    if (block.listItem || isLink || index === blocks.length - 1 || text.endsWith(":")) return;
    const bold = block.children.every((child) => child.marks.includes("strong"));
    const short = text.length <= SUBTITLE_MAX;
    const openEnded = text.length <= DOUBTFUL_LONG && !SENTENCE_END.test(text);
    if (short || openEnded || (bold && text.length <= DOUBTFUL_LONG)) {
      report.doubtful.push({ text, under: report.subtitles.at(-1) });
    }
  });
  return report;
}
