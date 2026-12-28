import assert from "node:assert/strict";
import { test } from "node:test";

import { isCronRequest } from "./cron-auth.ts";

test("accepts only the exact bearer secret", () => {
  assert.equal(isCronRequest("Bearer correct-horse", "correct-horse"), true);
  assert.equal(isCronRequest("Bearer correct-hors", "correct-horse"), false);
  assert.equal(isCronRequest("correct-horse", "correct-horse"), false);
  assert.equal(isCronRequest(null, "correct-horse"), false);
});

test("rejects everything when the secret is not configured", () => {
  assert.equal(isCronRequest("Bearer ", ""), false);
  assert.equal(isCronRequest("Bearer undefined", ""), false);
});
