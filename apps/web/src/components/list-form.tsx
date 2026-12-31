import { saveList } from "../app/lists/actions";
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
  };
  titles: PickedTitle[];
  error?: string;
}) {
  return (
    <form action={saveList} className="mt-8 space-y-6">
      {error && (
        <p role="alert" className="rounded-lg bg-red-500/10 p-3 text-sm text-danger">
          {error}
        </p>
      )}
      {list && <input type="hidden" name="listId" value={list.id} />}

      <label className="block text-sm text-ink-soft">
        <span className="mb-2 block">Name</span>
        <input
          name="title"
          required
          maxLength={100}
          defaultValue={list?.title}
          placeholder="Cozy reads for rainy days"
          className={field}
        />
      </label>

      <label className="block text-sm text-ink-soft">
        <span className="mb-2 block">Description (optional)</span>
        <textarea
          name="description"
          maxLength={500}
          rows={3}
          defaultValue={list?.description ?? ""}
          className={`${field} resize-none`}
        />
      </label>

      <div>
        <p className="mb-2 text-sm text-ink-soft">Stories</p>
        <TitlePicker
          initial={titles}
          max={200}
          label="Search for a story to add"
        />
      </div>

      <label className="flex items-center gap-2 text-sm text-ink-soft">
        <input
          type="checkbox"
          name="isPublic"
          defaultChecked={list?.is_public ?? true}
          className="accent-accent"
        />
        Anyone can see this list
      </label>

      <FormSubmitButton
        pendingText="Saving..."
        className="rounded-lg bg-accent px-6 py-3 font-semibold text-black hover:bg-accent-hover"
      >
        Save list
      </FormSubmitButton>
    </form>
  );
}
