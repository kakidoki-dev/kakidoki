import Link from "next/link";
import { setFollow } from "../app/social-actions";
import FormSubmitButton from "./form-submit-button";

const base = "rounded-lg px-5 py-2 font-semibold";
const filled = `${base} bg-accent text-black hover:bg-accent-hover`;

export default function FollowButton({
  profileId,
  username,
  isFollowing,
  isSignedIn,
}: {
  profileId: string;
  username: string;
  isFollowing: boolean;
  isSignedIn: boolean;
}) {
  if (!isSignedIn) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(`/profile/${username}`)}`}
        className={filled}
      >
        Follow
      </Link>
    );
  }

  return (
    <form action={setFollow}>
      <input type="hidden" name="profileId" value={profileId} />
      <input type="hidden" name="username" value={username} />
      <input type="hidden" name="follow" value={String(!isFollowing)} />
      <FormSubmitButton
        pendingText="Saving..."
        className={
          isFollowing
            ? `${base} border border-ink/20 bg-canvas hover:bg-ink/10`
            : filled
        }
      >
        {isFollowing ? "Unfollow" : "Follow"}
      </FormSubmitButton>
    </form>
  );
}
