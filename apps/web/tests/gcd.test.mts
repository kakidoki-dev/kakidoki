import assert from "node:assert/strict";
import test from "node:test";
import {
  catalogWindow, literalSearch, gcdApiUrl, seriesPage, coverUrl, coverBytes, MAX_COVER_BYTES,
} from "../src/lib/catalog/gcd-data.ts";

test("catalog pagination fetches one extra row and clamps invalid pages", () => {
  assert.deepEqual(catalogWindow(2), { page: 2, size: 25, start: 25, end: 50 });
  assert.equal(catalogWindow(NaN).page, 1);
  assert.equal(catalogWindow(-1).start, 0);
  assert.equal(catalogWindow(1000).page, 100);
  assert.equal(literalSearch("100%_\\"), "100\\%\\_\\\\");
});

test("GCD pagination cannot send the token to another host or endpoint family", () => {
  assert.equal(gcdApiUrl("?page=2"), "https://www.comics.org/api/v2/?page=2");
  for (const url of ["https://evil.example/api/v2/", "//evil.example/", "http://www.comics.org/api/v2/", "/accounts/", "https://name:password@www.comics.org/api/v2/"]) {
    assert.throws(() => gcdApiUrl(url));
  }
});

test("series validation refuses malformed pages before writing and normalizes years", () => {
  assert.deepEqual(seriesPage({ results: [{ id: 5, name: " Example ", year_began: 0 }], next: null }), {
    results: [{ id: 5, name: "Example", year_began: null }], next: null,
  });
  for (const response of [{}, { results: [], next: 1 }, { results: [{ id: -1, name: "X" }], next: null }]) {
    assert.throws(() => seriesPage(response));
  }
  assert.throws(() => seriesPage({ results: [], next: "https://evil.example/" }));
});

test("cover downloads require an explicitly trusted HTTPS host", () => {
  const hosts = ["www.comics.org"];
  assert.equal(coverUrl("https://www.comics.org/image?signature=example", hosts), "https://www.comics.org/image?signature=example");
  for (const url of ["http://www.comics.org/image", "https://127.0.0.1/image", "https://www.comics.org.evil.example/image", "https://www.comics.org:8443/image"]) {
    assert.throws(() => coverUrl(url, hosts));
  }
});

test("cover reader rejects HTML, SVG, empty images and oversized streamed bodies", async () => {
  await assert.rejects(coverBytes(new Response("<html>", { headers: { "content-type": "text/html" } })));
  await assert.rejects(coverBytes(new Response("<svg/>", { headers: { "content-type": "image/svg+xml" } })));
  await assert.rejects(coverBytes(new Response(new Uint8Array(), { headers: { "content-type": "image/png" } })));
  await assert.rejects(coverBytes(new Response(new Uint8Array(MAX_COVER_BYTES + 1), { headers: { "content-type": "image/jpeg" } })));
  assert.deepEqual(await coverBytes(new Response(new Uint8Array([1, 2]), { headers: { "content-type": "image/png" } })), new Uint8Array([1, 2]));
});
