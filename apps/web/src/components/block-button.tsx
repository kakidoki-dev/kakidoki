import { setBlock } from "../app/social-actions";
import FormSubmitButton from "./form-submit-button";

export default function BlockButton({
  profileId,
  username,
  isBlocked,
}: {
  profileId: string;
  username: string;
  isBlocked: boolean;
}) {
  return (
    <form action={setBlock}>
      <input type="hidden" name="profileId" value={profileId} />
      <input type="hidden" name="username" value={username} />
      <input type="hidden" name="block" value={String(!isBlocked)} />
      <FormSubmitButton
        pendingText="Saving..."
        confirmMessage={
          isBlocked
            ? undefined
            : `Block @${username}? You won’t see each other’s reviews, comments, replies or lists, and you’ll stop following each other. They aren’t told.`
        }
        className="rounded-lg border border-ink/20 bg-canvas px-5 py-2 font-semibold hover:bg-ink/10"
      >
        {isBlocked ? "Unblock" : "Block"}
      </FormSubmitButton>
    </form>
  );
}
