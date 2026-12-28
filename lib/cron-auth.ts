import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();

/** True only for `Authorization: Bearer <CRON_SECRET>`, which Vercel sends with every scheduled call. */
export function isCronRequest(
  authorization: string | null,
  secret = process.env.CRON_SECRET,
): boolean {
  if (!secret || !authorization) return false;
  // Equal-length hashes, compared in constant time: the answer leaks nothing about the secret.
  return timingSafeEqual(digest(authorization), digest(`Bearer ${secret}`));
}
