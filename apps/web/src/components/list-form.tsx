"use client";

import { useState } from "react";
import { saveList } from "../app/lists/actions";
import {
  isListSortOrder,
  listVisibilityOptions,
} from "../lib/reader-lists";
import FormSubmitButton from "./form-submit-button";
import TitlePicker, { type PickedTitle } from "./title-picker";

const field =
  "w-full rounded-lg border border-ink/10 bg-surface p-3 outline-none focus:border-accent";
export default function ListForm({
  list,
  titles,
  error,
}: {
  list?: {
    id: string;
    title: string;
    description: string | null;
    is_public: boolean;
    visibility: string;
    is_ranked: boolean;
    display_mode: string;
    sort_order: string;
  };
  titles: PickedTitle[];
  error?: string;
}) {
  const [displayMode, setDisplayMode] = useState<"rows" | "grid">(
    list?.display_mode === "rows" ? "rows" : "grid"
  );
  const [isRanked, setIsRanked] = useState(list?.is_ranked ?? false);
  const sortOrder =
    list && isListSortOrder(list.sort_order) ? list.sort_order : "manual";

  return (
    <form action={saveList} className="mt-8 space-y-8">
      {error && (
        <p role="alert" className="rounded-lg bg-red-500/10 p-3 text-sm text-danger">
          {error}
        </p>
      )}
      {list && <input type="hidden" name="listId" value={list.id} />}

      <div className="grid gap-6 md:grid-cols-2 md:gap-8">
        <div className="space-y-5">
          <label className="block text-sm font-medium text-ink-soft">
            <span className="mb-2 block">
              Name <span className="text-danger" aria-hidden="true">*</span>
              <span className="sr-only"> (required)</span>
            </span>
            <input
              name="title"
              required
              aria-required="true"
              maxLength={100}
              defaultValue={list?.title}
              placeholder="Cozy reads for rainy days"
              className={field}
            />
          </label>

          <label className="block text-sm font-medium text-ink-soft">
            <span className="mb-2 block">Who can view</span>
            <select
              name="visibility"
              defaultValue={
                list?.visibility ?? (list?.is_public ? "public" : "private")
              }
              className={field}
            >
              {listVisibilityOptions.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs font-normal text-ink-muted">
              Link-only lists won’t appear in public list browsing.
            </span>
          </label>

          <div>
            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input
                type="checkbox"
                name="isRanked"
                checked={isRanked}
                onChange={(event) => setIsRanked(event.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              Ranked list
            </label>
            <p className="ml-6 mt-1 text-xs text-ink-muted">
              Show each story’s position in the order below.
            </p>
          </div>

        </div>

        <label className="block text-sm font-medium text-ink-soft">
          <span className="mb-2 block">Description (optional)</span>
          <textarea
            name="description"
            maxLength={500}
            rows={14}
            defaultValue={list?.description ?? ""}
            className={`${field} h-full min-h-56 resize-y`}
          />
        </label>
      </div>

      <div>
        <p className="mb-2 text-sm text-ink-soft">Stories</p>
        <TitlePicker
          initial={titles}
          max={200}
          label="Search for a story to add"
          displayMode={displayMode}
          onDisplayModeChange={setDisplayMode}
          isRanked={isRanked}
          sortOrder={sortOrder}
        />
      </div>

      <FormSubmitButton
        pendingText="Saving..."
        className="rounded-lg bg-accent px-6 py-3 font-semibold text-black hover:bg-accent-hover"
      >
        Save list
      </FormSubmitButton>
    </form>
  );
}
