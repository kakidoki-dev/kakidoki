import type { Metadata } from "next";
import SiteHeader from "../../components/site-header";

export const metadata: Metadata = { title: "Terms and Conditions" };

const sections: [string, string[]][] = [
  [
    "Using KakiDoki",
    [
      "KakiDoki is a place to track, rate and talk about manga, manhwa, manhua and light novels. By creating an account or using the site, you agree to these terms. If you don’t agree with them, please don’t use the site.",
      "You must be at least 13 years old to have an account. If the law where you live asks for a higher age, that age applies. You must be at least 18 to turn on 18+ content.",
    ],
  ],
  [
    "Your account",
    [
      "Give a working email address, keep your password to yourself, and tell us if you think someone else is using your account. You are responsible for what happens under it.",
      "Don’t pretend to be another person, a moderator or KakiDoki itself.",
    ],
  ],
  [
    "What you post",
    [
      "Your reviews, comments, replies, lists, names and pictures stay yours. By posting them, you allow KakiDoki to store them and show them on the site for as long as they are posted.",
      "Your profile, favorites, public lists and followers can be seen by anyone. Reviews, comments and replies can be seen by signed-in readers. Your reading details stay private unless you choose to share them.",
    ],
  ],
  [
    "Community rules",
    [
      "Don’t post slurs, hate, threats, harassment or someone’s private information. Slurs are blocked automatically in names and posts.",
      "Don’t post anything illegal, any sexual content involving minors, spam, or links to pirated copies.",
      "Mark spoilers in your reviews, and post chapter comments under the right chapter.",
      "Don’t try to break the site, get around its limits, or collect its data in bulk.",
    ],
  ],
  [
    "Moderation",
    [
      "You can report comments, replies and lists that break these rules, and block readers you don’t want to deal with.",
      "Moderators can label spoilers and remove comments, replies and lists. We may also remove other content or close accounts that break these terms.",
    ],
  ],
  [
    "Titles, covers and other sites",
    [
      "Story details and covers come from MangaUpdates and belong to their owners. KakiDoki doesn’t host chapters to read, and it isn’t run by or connected to MangaUpdates, AniList or MyAnimeList.",
      "If something here uses your work without permission, tell us and we will look into it.",
    ],
  ],
  [
    "No guarantees",
    [
      "KakiDoki is provided as it is. We try to keep it running and correct, but we can’t promise that it will always be available, free of mistakes, or that nothing will ever be lost. As far as the law allows, we aren’t liable for losses that come from using the site. Nothing here takes away rights that the law gives you.",
    ],
  ],
  [
    "Changes and leaving",
    [
      "We may update these terms as the site grows, and the date at the top will change when we do. If you keep using KakiDoki after that, you accept the new version.",
      "You can stop using KakiDoki at any time.",
    ],
  ],
];

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      <article className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="text-4xl font-bold">Terms and Conditions</h1>
        <p className="mt-3 text-sm text-ink-muted">
          Last updated December 31, 2026
        </p>

        {sections.map(([title, paragraphs]) => (
          <section key={title} className="mt-10">
            <h2 className="text-xl font-bold">{title}</h2>
            {paragraphs.map((text) => (
              <p key={text} className="mt-3 leading-7 text-ink-soft">
                {text}
              </p>
            ))}
          </section>
        ))}
      </article>
    </main>
  );
}
