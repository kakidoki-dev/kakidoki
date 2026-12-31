"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  importBatch,
  readAniList,
  readMalExport,
} from "../app/dashboard/import/actions";
import { importBatchSize, type ImportEntry } from "../lib/import/entries";
import FormSubmitButton from "./form-submit-button";

const button =
  "rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-black hover:bg-accent-hover";
const field = "w-full rounded-lg border border-ink/10 bg-raised p-3 text-sm";
const empty = { entries: [] as ImportEntry[] };

type Progress = {
  running: boolean;
  done: number;
  total: number;
  added: number;
  skipped: number;
  missing: string[];
  error?: string;
};

export default function ListImporter() {
  const [aniList, aniListAction] = useActionState(readAniList, empty);
  const [mal, malAction] = useActionState(readMalExport, empty);
  const [progress, setProgress] = useState<Progress | null>(null);

  async function run(entries: ImportEntry[]) {
    const state: Progress = {
      running: true,
      done: 0,
      total: entries.length,
      added: 0,
      skipped: 0,
      missing: [],
    };
    setProgress({ ...state });

    // Small batches keep each request short and the progress bar honest.
    while (state.done < entries.length) {
      const batch = entries.slice(state.done, state.done + importBatchSize);

      try {
        const result = await importBatch(batch);

        if (result.busy) {
          await new Promise((resolve) => setTimeout(resolve, 10_000));
          continue;
        }
        if (result.error) throw new Error(result.error);

        state.added += result.added;
        state.skipped += result.skipped;
        state.missing = [...state.missing, ...result.missing];
        state.done += batch.length;
        setProgress({ ...state });
      } catch (error) {
        console.error(error);
        state.error =
          "The import stopped. What’s saved so far is safe, and you can run it again to continue.";
        break;
      }
    }

    setProgress({ ...state, running: false });
  }

  if (progress) {
    const percent = Math.round((progress.done / progress.total) * 100);

    return (
      <section className="mt-8 rounded-xl border border-ink/10 bg-surface p-6">
        <h2 className="text-xl font-semibold">
          {progress.running
            ? "Importing… keep this page open"
            : progress.error
              ? "Import stopped"
              : "Import finished"}
        </h2>
        <div
          role="progressbar"
          aria-label="Import progress"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-4 h-2 overflow-hidden rounded-full bg-ink/10"
        >
          <div
            className="h-full bg-accent transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p role="status" className="mt-3 text-sm text-ink-soft">
          {progress.done} of {progress.total} checked · {progress.added} added ·{" "}
          {progress.skipped} already in your library
        </p>
        {progress.error && (
          <p className="mt-3 text-sm text-danger">{progress.error}</p>
        )}
        {progress.missing.length > 0 && (
          <details className="mt-4" open={!progress.running}>
            <summary className="cursor-pointer text-sm text-ink-muted">
              {progress.missing.length} not found. Search for these by hand.
            </summary>
            <ul className="mt-3 max-h-60 space-y-1 overflow-y-auto text-sm">
              {progress.missing.map((title, index) => (
                <li key={index}>
                  <Link
                    href={`/explore?q=${encodeURIComponent(title)}`}
                    target="_blank"
                    className="text-accent-ink hover:underline"
                  >
                    {title}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
        {!progress.running && (
          <div className="mt-6 flex gap-3">
            <Link href="/dashboard" className={button}>
              Go to my library
            </Link>
            <button
              type="button"
              onClick={() => setProgress(null)}
              className="rounded-lg border border-ink/20 px-5 py-2 text-sm hover:bg-ink/10"
            >
              Import another list
            </button>
          </div>
        )}
      </section>
    );
  }

  const found = (state: { entries: ImportEntry[]; error?: string }) => (
    <>
      {state.error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {state.error}
        </p>
      )}
      {state.entries.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-lg bg-raised p-4">
          <p className="text-sm">
            Found {state.entries.length}{" "}
            {state.entries.length === 1 ? "title" : "titles"}.
          </p>
          <button
            type="button"
            onClick={() => void run(state.entries)}
            className={button}
          >
            Add to my library
          </button>
        </div>
      )}
    </>
  );

  return (
    <div className="mt-8 space-y-6">
      <section className="rounded-xl border border-ink/10 bg-surface p-6">
        <h2 className="text-xl font-semibold">From AniList</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Your AniList profile needs to be public.
        </p>
        <form action={aniListAction} className="mt-4 flex flex-wrap gap-3">
          <input
            name="username"
            required
            maxLength={20}
            aria-label="AniList username"
            placeholder="AniList username"
            className={`${field} max-w-xs`}
          />
          <FormSubmitButton pendingText="Looking..." className={button}>
            Find my list
          </FormSubmitButton>
        </form>
        {found(aniList)}
      </section>

      <section className="rounded-xl border border-ink/10 bg-surface p-6">
        <h2 className="text-xl font-semibold">From MyAnimeList</h2>
        <p className="mt-1 text-sm text-ink-muted">
          On MyAnimeList, export your manga list, then choose that file here.
        </p>
        <form action={malAction} className="mt-4 flex flex-wrap gap-3">
          <input
            type="file"
            name="file"
            required
            accept=".xml,.gz"
            aria-label="MyAnimeList export file"
            className={`${field} max-w-xs`}
          />
          <FormSubmitButton pendingText="Reading..." className={button}>
            Read file
          </FormSubmitButton>
        </form>
        {found(mal)}
      </section>
    </div>
  );
}
