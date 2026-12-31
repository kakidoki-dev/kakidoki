import { setPostMute } from "../app/social-actions";
import type { PostTarget } from "../lib/social";
import FormSubmitButton from "./form-submit-button";

export default function MuteButton({
  target,
  postId,
  slug,
  isMuted,
}: {
  target: PostTarget;
  postId: string;
  slug: string;
  isMuted: boolean;
}) {
  return (
    <form action={setPostMute} className="shrink-0">
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="postId" value={postId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="mute" value={String(!isMuted)} />
      <FormSubmitButton
        pendingText="Saving..."
        className="py-1.5 text-sm text-ink-muted hover:text-ink hover:underline"
      >
        {isMuted ? "🔕 Muted. Unmute" : `Mute this ${target}`}
      </FormSubmitButton>
    </form>
  );
}
