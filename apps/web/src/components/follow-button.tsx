import Link from "next/link";
import { setFollow } from "../app/social-actions";
import FormSubmitButton from "./form-submit-button";

export default function FollowButton({
  profileId,
  username,
  isFollowing,
  followsMe = false,
  isSignedIn = true,
  compact = false,
}: {
  profileId: string;
  username: string;
  isFollowing: boolean;
  followsMe?: boolean;
  isSignedIn?: boolean;
  compact?: boolean;
}) {
  const base = `rounded-lg font-semibold whitespace-nowrap ${
    compact ? "px-3 py-1.5 text-sm" : "px-5 py-2"
  }`;
  const filled = `${base} bg-accent text-black hover:bg-accent-hover`;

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
        {isFollowing ? "Unfollow" : followsMe ? "Follow back" : "Follow"}
      </FormSubmitButton>
    </form>
  );
}
