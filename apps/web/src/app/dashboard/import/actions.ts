"use server";

import { gunzipSync } from "node:zlib";
import {
  CatalogBusyError,
  findOrAddSeries,
} from "../../../lib/catalog/mangaupdates";
import {
  cleanBatch,
  fromAniList,
  maxImportEntries,
  parseMalExport,
  type ImportEntry,
} from "../../../lib/import/entries";
import { createClient } from "../../../lib/supabase/server";

export type ReadListState = { entries: ImportEntry[]; error?: string };
export type BatchResult = {
  added: number;
  skipped: number;
  missing: string[];
  busy?: boolean;
  error?: string;
};

const failed = (error: string): ReadListState => ({ entries: [], error });

async function getSignedInClient() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user ? { supabase, user } : null;
}

export async function readAniList(
  _previous: ReadListState,
  formData: FormData
): Promise<ReadListState> {
  if (!(await getSignedInClient())) return failed("Log in to import a list.");

  const name = String(formData.get("username") ?? "").trim();
  if (!/^\w{2,20}$/.test(name)) return failed("Enter your AniList username.");

  try {
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: `query ($name: String) {
          MediaListCollection(userName: $name, type: MANGA) {
            lists {
              entries {
                status
                progress
                media {
                  title { romaji english native }
                  format
                  countryOfOrigin
                  chapters
                }
              }
            }
          }
        }`,
        variables: { name },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    if (response.status === 404) {
      return failed("AniList has no user with that name, or the list is private.");
    }
    if (!response.ok) {
      return failed("AniList isn’t answering right now. Try again in a minute.");
    }

    const body = await response.json();
    const lists = body.data?.MediaListCollection?.lists ?? [];
    const entries = fromAniList(
      lists.flatMap((list: { entries?: [] }) => list.entries ?? [])
    );

    return entries.length > 0
      ? { entries: entries.slice(0, maxImportEntries) }
      : failed("That AniList account has no public manga list.");
  } catch (error) {
    console.error("AniList import failed:", error);
    return failed("AniList isn’t answering right now. Try again in a minute.");
  }
}

export async function readMalExport(
  _previous: ReadListState,
  formData: FormData
): Promise<ReadListState> {
  if (!(await getSignedInClient())) return failed("Log in to import a list.");

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return failed("Choose your MyAnimeList export file.");
  }
  if (file.size > 5 * 1024 * 1024) return failed("That file is over 5 MB.");

  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const isGzip = bytes[0] === 0x1f && bytes[1] === 0x8b;
    const xml = isGzip
      ? gunzipSync(bytes, { maxOutputLength: 20 * 1024 * 1024 })
      : bytes;
    const entries = parseMalExport(xml.toString("utf8"));

    return entries.length > 0
      ? { entries: entries.slice(0, maxImportEntries) }
      : failed("No manga found. Export your manga list, not your anime list.");
  } catch {
    return failed("That file couldn’t be read. Use the .xml or .xml.gz export.");
  }
}

export async function importBatch(batch: ImportEntry[]): Promise<BatchResult> {
  const result: BatchResult = { added: 0, skipped: 0, missing: [] };
  const session = await getSignedInClient();
  if (!session) return { ...result, error: "Log in to import a list." };

  const { supabase, user } = session;
  const entries = cleanBatch(batch);
  const rows = new Map<string, Record<string, unknown>>();

  try {
    await Promise.all(
      entries.map(async (entry) => {
        const mediaId = await findOrAddSeries(entry.titles, entry.mediaType);

        if (!mediaId) {
          result.missing.push(entry.titles[0]);
        } else if (!rows.has(mediaId)) {
          rows.set(mediaId, {
            user_id: user.id,
            media_id: mediaId,
            status: entry.status,
            current_chapter: entry.progress,
            total_chapters: entry.total,
          });
        }
      })
    );
  } catch (error) {
    if (error instanceof CatalogBusyError) {
      return { added: 0, skipped: 0, missing: [], busy: true };
    }

    console.error("Import batch failed:", error);
    return {
      added: 0,
      skipped: 0,
      missing: entries.map((entry) => entry.titles[0]),
    };
  }

  if (rows.size > 0) {
    // Stories already in the library keep their own progress.
    const { data, error } = await supabase
      .from("reading_logs")
      .upsert([...rows.values()], {
        onConflict: "user_id,media_id",
        ignoreDuplicates: true,
      })
      .select("media_id");

    if (error) return { ...result, error: "Unable to save to your library." };

    result.added = data.length;
    result.skipped = rows.size - data.length;
  }

  return result;
}
