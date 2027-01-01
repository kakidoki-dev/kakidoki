import assert from "node:assert/strict";
import test from "node:test";
import {
  getAlternativeTitles,
  getGenres,
  getStatus,
  interleave,
  isAdultTitle,
  matchesQuery,
  toMediaRow,
} from "../src/lib/catalog/series.ts";

test("rates violent and adult titles 18+", () => {
  assert.equal(isAdultTitle({ genres: [{ genre: "Mature" }] }), false);
  assert.equal(isAdultTitle({ genres: [{ genre: "Adult" }] }), true);
  assert.equal(
    isAdultTitle({ description: "It has graphic violence (gore, rape, etc)." }),
    true
  );
  assert.equal(
    isAdultTitle({ genres: [{ genre: "Shounen" }], description: "Pirates." }),
    false
  );
});

test("matches original titles, punctuation and word order", () => {
  assert.equal(matchesQuery("進撃の巨人", ["Attack on Titan", "進撃の巨人"]), true);
  assert.equal(matchesQuery("spy family", ["SPY×FAMILY"]), true);
  assert.equal(matchesQuery("titan attack", ["Attack on Titan"]), true);
  assert.equal(matchesQuery("one piece", ["Steel Ball Run", undefined]), false);
});

test("lists each genre once", () => {
  assert.deepEqual(
    getGenres({ genres: [{ genre: " Action " }, { genre: "Action" }, {}] }),
    ["Action"]
  );
  assert.deepEqual(getGenres({}), []);
});

test("reads the publication status", () => {
  assert.equal(getStatus({ completed: true, status: "Ongoing" }), "completed");
  assert.equal(getStatus({ status: "12 Volumes (Hiatus)" }), "hiatus");
  assert.equal(getStatus({ status: "42 Volumes (Ongoing)" }), "publishing");
  assert.equal(getStatus({}), null);
});

test("builds a database row from a search result", () => {
  const row = toMediaRow(
    {
      title: " Pokémon Adventures ",
      year: "1997-2000",
      description: "<b>Red</b>  starts out.",
      image: { url: { original: "https://img/1.png" } },
    },
    "42",
    "manga"
  );

  assert.equal(row?.slug, "pokemon-adventures-mu-42");
  assert.equal(row?.release_year, 1997);
  assert.equal(row?.description, "Red starts out.");
  assert.equal(row?.cover_url, "https://img/1.png");
  assert.equal(toMediaRow({ title: " " }, "1", "manga"), null);
});

test("drops duplicate alternative titles", () => {
  assert.deepEqual(
    getAlternativeTitles({
      title: "A",
      associated: [{ title: "A" }, { title: "B" }, { title: "B " }, {}],
    }),
    ["B"]
  );
});

test("mixes lists of different lengths", () => {
  assert.deepEqual(interleave([[1, 4, 6], [2], [3, 5]]), [1, 2, 3, 4, 5, 6]);
});
