import assert from "node:assert/strict";
import { test } from "node:test";

import { linesToBlocks, plainTextToLines, reportOf } from "./story-paste.ts";

const styles = (text: string) => {
  let key = 0;
  return linesToBlocks(plainTextToLines(text), () => `k${key++}`).map(
    (block) => block.listItem ?? block.style,
  );
};

test("marks short lines without a final full stop as subtitles", () => {
  const story = [
    "Unde era raiul? O întrebare veche de două mii de ani",
    "Cartea Facerii spune că Dumnezeu a sădit o grădină în Eden.",
    "",
    "Oamenii din spatele hărții",
    "Fiul bărbierului din Dillingen",
    "Scherer s-a născut la Dillingen.",
    "Harta din „Geographia Naturalis”",
    "Harta face parte din prima parte.",
  ].join("\n");
  assert.deepEqual(styles(story), [
    "subtitlu",
    "normal",
    "subtitlu",
    "subtitlu",
    "normal",
    "subtitlu",
    "normal",
  ]);
});

test("keeps short sentences, list items and the last line as they are", () => {
  assert.deepEqual(
    styles("Titlul e „Raiul pământesc”.\nFiecare parte are:\n* Geografia\n* Atlasul\nSfârșit"),
    ["normal", "normal", "bullet", "bullet", "normal"],
  );
});

test("keeps bold and links in paragraphs, drops bold in subtitles", () => {
  const [title, body] = linesToBlocks(
    [
      { spans: [{ text: "Grădina cu zid", strong: true }] },
      { spans: [{ text: "Vezi " }, { text: "harta", strong: true, href: "https://x.ro" }] },
    ],
    () => "k",
  );
  assert.equal(title.style, "subtitlu");
  assert.deepEqual(title.children[0].marks, []);
  assert.deepEqual(body.children[1].marks, ["strong", "k"]);
  assert.equal(body.markDefs[0].href, "https://x.ro");
});

test("a link on its own row is not a subtitle", () => {
  const [link] = linesToBlocks(
    [{ spans: [{ text: "Citiți aici", href: "https://x.ro" }] }, { spans: [{ text: "Text." }] }],
    () => "k",
  );
  assert.equal(link.style, "normal");
});

test("numbered titles are subtitles, numbered runs are lists", () => {
  assert.deepEqual(
    styles("7. Harta Moldovei\nHarta arată Moldova.\n\n8. Țările Române\nAlt text."),
    ["subtitlu", "normal", "subtitlu", "normal"],
  );
  assert.deepEqual(styles("Pașii sunt:\n1. Primul\n2. Al doilea"), ["normal", "number", "number"]);
});

test("reports what was marked and which rows to check, with their place", () => {
  const blocks = linesToBlocks(
    plainTextToLines("Grădina cu zid\nCele patru râuri.\nParagraful spune:\n* punct\nFinal."),
    () => "k",
  );
  assert.deepEqual(reportOf(blocks), {
    subtitles: ["Grădina cu zid"],
    doubtful: [{ text: "Cele patru râuri.", under: "Grădina cu zid" }],
  });
});
