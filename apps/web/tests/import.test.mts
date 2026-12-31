import assert from "node:assert/strict";
import test from "node:test";
import {
  cleanBatch,
  fromAniList,
  parseMalExport,
} from "../src/lib/import/entries.ts";
import { rotatingPage, sameTitle } from "../src/lib/catalog/series.ts";
import { cleanTags } from "../src/lib/tags.ts";

test("reads a MyAnimeList export", () => {
  const xml = `<myanimelist>
    <manga><manga_title><![CDATA[Spy x Family]]></manga_title><manga_chapters>0</manga_chapters>
      <my_read_chapters>42</my_read_chapters><my_status>Reading</my_status></manga>
    <manga><manga_title>Tom &amp; Co</manga_title><manga_chapters>10</manga_chapters>
      <my_read_chapters>10</my_read_chapters><my_status>Completed</my_status></manga>
  </myanimelist>`;

  assert.deepEqual(parseMalExport(xml), [
    { titles: ["Spy x Family"], status: "reading", progress: 42, total: null, mediaType: null },
    { titles: ["Tom & Co"], status: "completed", progress: 10, total: 10, mediaType: null },
  ]);
  assert.deepEqual(parseMalExport("<anime></anime>"), []);
});

test("reads AniList entries once, with the right type", () => {
  const entry = {
    status: "PAUSED",
    progress: 7,
    media: {
      title: { romaji: "Na Honjaman Level Up", english: "Solo Leveling", native: null },
      format: "MANGA",
      countryOfOrigin: "KR",
      chapters: 201,
    },
  };

  assert.deepEqual(fromAniList([entry, entry]), [
    {
      titles: ["Na Honjaman Level Up", "Solo Leveling"],
      status: "on_hold",
      progress: 7,
      total: 201,
      mediaType: "manhwa",
    },
  ]);
});

test("rejects tampered batches", () => {
  assert.deepEqual(cleanBatch("nope"), []);
  assert.deepEqual(cleanBatch([null, { titles: ["A"], status: "hacked" }]), []);
  assert.deepEqual(
    cleanBatch([
      { titles: ["A", 5], status: "reading", progress: -3, total: 1, mediaType: "x" },
    ]),
    [{ titles: ["A"], status: "reading", progress: 0, total: 1, mediaType: null }]
  );
  assert.equal(
    cleanBatch(Array(50).fill({ titles: ["A"], status: "reading" })).length,
    6
  );
});

test("matches titles across sites without guessing", () => {
  assert.equal(sameTitle("SPY×FAMILY", "Spy Family"), true);
  assert.equal(sameTitle("Overlord", "Overlord (Novel)"), true);
  assert.equal(sameTitle("Naruto", "Naruto Gaiden"), false);
  assert.equal(sameTitle("!!!", "???"), false);
});

test("rotates home pages every half hour within range", () => {
  const halfHour = 30 * 60_000;
  const pages = Array.from({ length: 7 }, (_, i) => rotatingPage(i * halfHour, 0));
  assert.deepEqual([...pages].sort(), [2, 3, 4, 5, 6, 7, 8]);
  assert.equal(rotatingPage(0, 1), rotatingPage(halfHour - 1, 1));
});

test("keeps only known tags", () => {
  assert.deepEqual(cleanTags(["mood:cozy", "mood:cozy", "x", 3]), ["mood:cozy"]);
  assert.deepEqual(cleanTags("mood:cozy", "warning:"), []);
  assert.deepEqual(cleanTags(undefined), []);
});
