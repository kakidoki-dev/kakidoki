import { reportPost } from "../app/social-actions";
import { reportReasons, type ReportKind } from "../lib/reports";
import FormSubmitButton from "./form-submit-button";

export default function ReportButton({
  kind,
  postId,
  slug,
  isReported,
}: {
  kind: ReportKind;
  postId: string;
  // The story the post is on. Lists have their own page instead.
  slug?: string;
  isReported: boolean;
}) {
  if (isReported) {
    return <span className="py-1.5 text-xs text-ink-faint">Reported</span>;
  }

  return (
    <details className="min-w-0 text-xs open:w-full">
      <summary className="w-fit cursor-pointer list-none py-1.5 text-ink-muted hover:text-ink hover:underline [&::-webkit-details-marker]:hidden">
        ⚑ Report
      </summary>
      <form
        action={reportPost}
        className="mt-1 flex flex-wrap items-center gap-2"
      >
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="postId" value={postId} />
        <input type="hidden" name="slug" value={slug ?? ""} />
        <select
          name="reason"
          required
          defaultValue=""
          aria-label={`Why are you reporting this ${kind}?`}
          className="min-w-0 flex-1 rounded-lg border border-ink/10 bg-canvas p-2 text-sm text-ink sm:max-w-64"
        >
          <option value="" disabled>
            What’s wrong?
          </option>
          {Object.entries(reportReasons).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <FormSubmitButton
          pendingText="Sending..."
          className="rounded-lg border border-ink/20 px-4 py-2 text-sm font-semibold hover:bg-ink/10"
        >
          Send report
        </FormSubmitButton>
      </form>
    </details>
  );
}
