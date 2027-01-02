import { getMemberBadges } from "../lib/member-badges";
import Badges from "./badges";

// The Admin, Mod and Writer badges for a name shown by a server component.
export default async function UserBadges({ username }: { username: string }) {
  return <Badges badges={(await getMemberBadges()).get(username)} />;
}
