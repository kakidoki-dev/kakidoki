import assert from "node:assert/strict";
import test from "node:test";
import {
  profileBadges,
  ratingBars,
  tasteSummary,
} from "../src/lib/profile-stats.ts";

test("describes a reader's taste", () => {
  const taste = (types: Record<string, number>, mood = null as string | null, pace = null as string | null) =>
    tasteSummary({ types, mood, pace });

  assert.equal(taste({ manga: 2 }), null);
  assert.equal(
    taste({ manga: 1, manhwa: 5 }, "mood:dark", "pace:slow"),
    "Mostly dark, slow-paced manhwa"
  );
  assert.equal(taste({ light_novel: 4 }), "Mostly light novels");
  assert.equal(
    taste({ manga: 2, manhwa: 2 }, "mood:cozy"),
    "A mix of cozy manga and manhwa"
  );
});

test("counts every half star", () => {
  const bars = ratingBars([0.5, 4, 4, 5]);
  assert.equal(bars.length, 10);
  assert.deepEqual(bars[7], { stars: 4, count: 2 });
  assert.equal(bars.reduce((sum, bar) => sum + bar.count, 0), 4);
});

test("private details never show up as badges", () => {
  const names = (input: Parameters<typeof profileBadges>[0]) =>
    profileBadges(input).filter((b) => b.earned).map((b) => b.name);

  assert.deepEqual(names({ reading: null, reviews: null, lists: 1 }), ["Curator"]);
  assert.equal(profileBadges({ reading: null, reviews: 1, lists: 0 }).length, 3);
  assert.deepEqual(
    names({ reading: { chapters: 100, completed: 1 }, reviews: 10, lists: 0 }),
    ["First review", "Critic", "First finish", "Page turner"]
  );
});
