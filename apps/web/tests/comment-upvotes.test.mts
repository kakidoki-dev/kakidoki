import assert from "node:assert/strict";
import test from "node:test";
import { commentPage, commentSort, discussionHref, optimisticUpvote } from "../src/lib/comment-upvotes.ts";

test("discussion parameters default safely and bound pagination", () => {
  assert.equal(commentSort("top"), "top");
  for (const value of [undefined, "invalid", ["top"], null]) assert.equal(commentSort(value), "newest");
  assert.equal(commentPage("2"), 2);
  assert.equal(commentPage("1001"), 1000);
  for (const value of [undefined, "-2", "1.5", "Infinity", "9007199254740993", ["2"]]) {
    assert.equal(commentPage(value), 1);
  }
  assert.equal(discussionHref("a-story", "top", 2), "/media/a-story?commentSort=top&commentPage=2#discussion");
});

test("optimistic upvotes add, remove and treat repeated desired states as no-ops", () => {
  const initial = { upvoted: false, count: 4 };
  const voted = optimisticUpvote(initial, true);
  assert.deepEqual(voted, { upvoted: true, count: 5 });
  assert.equal(optimisticUpvote(voted, true), voted);
  assert.deepEqual(optimisticUpvote(voted, false), initial);
  assert.deepEqual(optimisticUpvote({ upvoted: true, count: 0 }, false), { upvoted: false, count: 0 });
});
