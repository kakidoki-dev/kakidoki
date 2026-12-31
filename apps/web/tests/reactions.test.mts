import assert from "node:assert/strict";
import test from "node:test";
import { summarizeReactions } from "../src/lib/reactions.ts";

test("adds up reactions and finds the reader's own", () => {
  const result = summarizeReactions(
    [
      { targetId: "a", userId: "me", type: "funny" },
      { targetId: "a", userId: "you", type: "funny" },
      { targetId: "b", userId: "you", type: "heart" },
      { targetId: "b", userId: "you2", type: "unknown" },
    ],
    "me"
  );

  assert.deepEqual(result.get("a"), {
    counts: { heart: 0, sad: 0, funny: 2, angry: 0 },
    mine: "funny",
  });
  assert.equal(result.get("b")?.mine, null);
  assert.equal(result.get("b")?.counts.heart, 1);
});
