import Link from "next/link";
import Avatar from "./avatar";
import UserBadges from "./user-badges";

export type Reviewer = {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  reviews: number;
  recent_reviews: number;
};

export default function ReviewerList({ reviewers }: { reviewers: Reviewer[] }) {
  return (
    <ol className="divide-y divide-ink/10">
      {reviewers.map((reviewer) => {
        const name = reviewer.display_name || reviewer.username;

        return (
          <li key={reviewer.username}>
            <Link
              href={`/profile/${reviewer.username}`}
              className="group flex items-center gap-3 py-3"
            >
              <Avatar name={name} url={reviewer.avatar_url} className="h-11 w-11" />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5">
                  <span className="truncate font-semibold group-hover:text-accent-ink">
                    {name}
                  </span>
                  <UserBadges username={reviewer.username} />
                </span>
                <span className="block text-sm text-ink-muted">
                  {reviewer.reviews}{" "}
                  {Number(reviewer.reviews) === 1 ? "review" : "reviews"}
                  {`, ${reviewer.recent_reviews} this month`}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
