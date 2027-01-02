import { setMemberRole } from "../app/social-actions";
import FormSubmitButton from "./form-submit-button";

const texts = {
  writer: {
    give: "Give Writer badge",
    remove: "Remove Writer badge",
    confirmGive: (name: string) =>
      `Give ${name} the Writer badge? Check first that they really are the author.`,
    confirmRemove: (name: string) => `Remove the Writer badge from ${name}?`,
  },
  mod: {
    give: "Make moderator",
    remove: "Remove moderator",
    confirmGive: (name: string) =>
      `Make ${name} a moderator? They’ll be able to handle reports, delete comments, replies and lists, add stories and give Writer badges.`,
    confirmRemove: (name: string) =>
      `Remove ${name} as a moderator? They’ll lose their moderator tools and badge.`,
  },
};

// Shown to moderators (Writer) and admins (both) on other people's profiles.
export default function RoleButton({
  role,
  profileId,
  username,
  hasRole,
}: {
  role: keyof typeof texts;
  profileId: string;
  username: string;
  hasRole: boolean;
}) {
  const text = texts[role];
  const name = `@${username}`;

  return (
    <form action={setMemberRole}>
      <input type="hidden" name="role" value={role} />
      <input type="hidden" name="profileId" value={profileId} />
      <input type="hidden" name="username" value={username} />
      <input type="hidden" name="give" value={String(!hasRole)} />
      <FormSubmitButton
        pendingText="Saving..."
        confirmMessage={
          hasRole ? text.confirmRemove(name) : text.confirmGive(name)
        }
        className="rounded-lg border border-ink/20 bg-canvas px-5 py-2 font-semibold hover:bg-ink/10"
      >
        {hasRole ? text.remove : text.give}
      </FormSubmitButton>
    </form>
  );
}
