import { getMemberBadges } from "../lib/member-badges";
import Badges from "./badges";

// The Admin, Mod and Writer badges for a name shown by a server component.
export default async function UserBadges({
  username,
  large,
}: {
  username: string;
  large?: boolean;
}) {
  return (
    <Badges
      username={username}
      badges={(await getMemberBadges()).get(username)}
      large={large}
    />
  );
}
