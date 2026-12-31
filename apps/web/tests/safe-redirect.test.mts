import assert from "node:assert/strict";
import test from "node:test";
import { safeRedirectPath } from "../src/lib/safe-redirect.ts";

test("keeps paths on this site", () => {
  assert.equal(safeRedirectPath("/media/berserk-mu-1"), "/media/berserk-mu-1");
  assert.equal(safeRedirectPath("/explore?q=a#top"), "/explore?q=a#top");
});

test("sends anything else to the homepage", () => {
  const unsafe = [
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/.//evil.example",
    "https://evil.example",
    "",
    null,
    undefined,
  ];

  for (const value of unsafe) assert.equal(safeRedirectPath(value), "/");
});
