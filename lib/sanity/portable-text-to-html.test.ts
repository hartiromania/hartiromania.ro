import assert from "node:assert/strict";
import { test } from "node:test";

import { storyToHtml } from "./portable-text-to-html.ts";

const linked = (href: string) => {
  const blocks = [
    {
      _type: "block",
      _key: "b",
      style: "normal",
      markDefs: [{ _type: "link", _key: "l", href }],
      children: [{ _type: "span", _key: "s", text: "aici", marks: ["l"] }],
    },
  ];
  return storyToHtml(blocks);
};

test("keeps normal links as they were", () => {
  assert.equal(
    linked("https://www.emag.ro/x"),
    '<p class="mb-4"><a class="text-accent-orange underline" href="https://www.emag.ro/x" target="_blank" rel="noopener noreferrer">aici</a></p>',
  );
  assert.match(linked("/produse/harti") ?? "", /href="\/produse\/harti">/);
});

test("drops script links and escapes quotes", () => {
  assert.doesNotMatch(linked("javascript:alert(1)") ?? "", /javascript/);
  assert.doesNotMatch(linked('https://a.ro/" onclick="x') ?? "", /" onclick="/);
});
