import { parseArgs } from "node:util";
import { setTimeout as pause } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import {
  COVER_BUCKET, GCD_API, coverBytes, coverUrl, gcdApiUrl, seriesPage,
} from "../src/lib/catalog/gcd-data.ts";

async function main() {
  const { values } = parseArgs({ options: {
    query: { type: "string" }, pages: { type: "string", default: "1" },
    rating: { type: "string", default: "adult" }, project: { type: "string" },
    help: { type: "boolean" },
  } });
  if (values.help) {
    console.log("Usage: pnpm --filter web import:gcd --query Batman [--pages 1..5] [--rating general|teen|mature|adult] [--project project.supabase.co]");
    console.log("New titles default to adult until reviewed. Remote writes require an exact --project hostname. See docs/gcd-production.md.");
    return;
  }
  const query = values.query?.trim();
  const pages = Number(values.pages);
  if (!query || query.length > 100 || !Number.isInteger(pages) || pages < 1 || pages > 5 ||
    !["general", "teen", "mature", "adult"].includes(values.rating!)) {
    throw new Error("Provide a query (1–100 characters), 1–5 pages, and a valid rating. Use --help.");
  }
  const token = process.env.GCD_API_TOKEN;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!token || !supabaseUrl || !secret) {
    throw new Error("Set GCD_API_TOKEN, NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in the import environment.");
  }
  const target = new URL(supabaseUrl);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(target.hostname);
  if (target.username || target.password || target.pathname !== "/" || target.search || target.hash ||
    (!local && target.protocol !== "https:") ||
    (!local && values.project !== target.hostname)) {
    throw new Error("Use a Supabase base URL; remote imports require --project matching its exact hostname.");
  }
  const admin = createClient(supabaseUrl, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const covers = process.env.GCD_DISPLAY_COVERS === "true";
  const hosts = (process.env.GCD_COVER_HOSTS ?? "www.comics.org,comics.org")
    .split(",").map((host) => host.trim().toLowerCase()).filter(Boolean);
  if (covers) {
    const { error } = await admin.storage.getBucket(COVER_BUCKET);
    if (error) throw new Error("Apply the comic cover storage migration before enabling covers.");
  }
  let requests = 0;
  async function requestJson(url: string): Promise<unknown> {
    // Sequential, bounded imports; no visitor-controlled calls or retry loops.
    await pause(1000);
    requests += 1;
    const response = await fetch(gcdApiUrl(url), {
      headers: { Accept: "application/json", Authorization: `Token ${token}` },
      signal: AbortSignal.timeout(15000), redirect: "error",
    });
    if (response.status === 429) {
      const retry = response.headers.get("retry-after");
      const delay = retry && /^\d+$/.test(retry) ? `${retry} seconds` : "the Retry-After period specified by GCD";
      throw new Error(`GCD rate limit reached. Import stopped; wait ${delay} before running again.`);
    }
    if (!response.ok) throw new Error(`GCD returned HTTP ${response.status}; import stopped.`);
    if (!response.headers.get("content-type")?.includes("application/json")) {
      throw new Error("GCD did not return JSON; check account access before retrying.");
    }
    return response.json();
  }

  async function cacheCover(seriesId: number): Promise<string | null> {
    const folder = String(seriesId);
    const storage = admin.storage.from(COVER_BUCKET);
    const { data: files, error } = await storage.list(folder, { search: "cover", limit: 10 });
    if (error) throw new Error("Could not check cached covers.");
    const path = `${folder}/cover`;
    if (files?.some((file) => file.name === "cover")) {
      return storage.getPublicUrl(path).data.publicUrl;
    }
    const url = new URL("issues/", GCD_API);
    url.search = new URLSearchParams({ series: folder, number: "1", variant_of: "false", page_size: "5" }).toString();
    const issues = await requestJson(url.href);
    if (!issues || typeof issues !== "object" || !("results" in issues) || !Array.isArray(issues.results)) {
      throw new Error("Unexpected GCD issue response.");
    }
    const source = issues.results.find((issue: unknown) =>
      issue && typeof issue === "object" && "cover_url" in issue &&
      typeof issue.cover_url === "string" && issue.cover_url.length > 0
    )?.cover_url;
    if (!source) return null;
    await pause(1000);
    // No Authorization header, redirects or signed URLs exposed to visitors.
    const response = await fetch(coverUrl(source, hosts), {
      redirect: "error", signal: AbortSignal.timeout(15000),
    });
    const bytes = await coverBytes(response);
    const { error: uploadError } = await storage.upload(path, bytes, {
      contentType: response.headers.get("content-type")!.split(";")[0],
      cacheControl: "31536000", upsert: false,
    });
    if (uploadError) throw new Error("Could not store the cover; rerun the import to reuse an existing upload.");
    return storage.getPublicUrl(path).data.publicUrl;
  }

  const first = new URL("series/", GCD_API);
  first.search = new URLSearchParams({ name: query, page_size: "25" }).toString();
  let next: string | null = first.href;
  const visited = new Set<string>();
  let imported = 0;
  for (let page = 0; page < pages && next; page += 1) {
    if (visited.has(next)) throw new Error("GCD returned a repeated pagination URL.");
    visited.add(next);
    const result = seriesPage(await requestJson(next));
    for (const series of result.results) {
      const { data: existing, error: lookupError } = await admin.from("media")
        .select("id, cover_url, content_rating")
        .eq("external_source", "gcd").eq("external_id", String(series.id)).maybeSingle();
      if (lookupError) throw new Error("Could not check existing comic metadata.");
      const { error } = await admin.from("media").upsert({
        title: series.name, slug: `gcd-${series.id}`, media_type: "comics",
        external_source: "gcd", external_id: String(series.id),
        release_year: series.year_began, content_rating: values.rating,
      }, { onConflict: "external_source,external_id", ignoreDuplicates: true });
      if (error) throw new Error("Comic insert failed; check the database migrations.");
      // Do not reset curated metadata, age ratings, reviews, or existing covers.
      // Adult covers stay private by omission: the cover bucket is public.
      if (covers && !existing?.cover_url && (existing?.content_rating ?? values.rating) !== "adult") {
        const cached = await cacheCover(series.id);
        if (cached) {
          const { error: coverError } = await admin.from("media").update({ cover_url: cached })
            .eq("external_source", "gcd").eq("external_id", String(series.id)).is("cover_url", null);
          if (coverError) throw new Error("Could not save the cached cover URL.");
        }
      }
      imported += 1;
    }
    console.log(`Processed page ${page + 1}: ${result.results.length} series.`);
    next = result.next;
  }
  console.log(`Done: ${imported} series processed, ${requests} GCD API requests. Existing records were preserved.`);
  if (next) console.log("More results exist; narrow the query instead of scanning the full catalog.");
}

main().catch((error: unknown) => {
  // Never dump fetch error objects, headers, credentials or signed URLs.
  const message = error instanceof Error ? error.message : "Import failed.";
  console.error(message.includes("http") || message.includes("sb_secret_") ? "Import failed; check configuration and connectivity." : message);
  process.exitCode = 1;
});
