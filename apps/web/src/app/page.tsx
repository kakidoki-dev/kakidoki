"use client";

import { useMemo, useState } from "react";

type Manga = {
  id: number;
  title: string;
  author: string;
  genre: string;
  rating: string;
  symbol: string;
  detail: string;
  year: number;
  chapters: number;
};

const manga: Manga[] = [
  {
    id: 1,
    title: "Berserk",
    author: "Kentaro Miura",
    genre: "Dark Fantasy",
    rating: "4.9",
    symbol: "BERSERK",
    detail: "A dark journey through fate, ambition, and sacrifice.",
    year: 1989,
    chapters: 376,
  },
  {
    id: 2,
    title: "Vagabond",
    author: "Takehiko Inoue",
    genre: "Historical",
    rating: "4.9",
    symbol: "武蔵",
    detail: "The journey of a swordsman searching for meaning.",
    year: 1998,
    chapters: 327,
  },
  {
    id: 3,
    title: "Goodnight Punpun",
    author: "Inio Asano",
    genre: "Drama",
    rating: "4.7",
    symbol: "おやすみ",
    detail: "An intimate story about growing up and finding yourself.",
    year: 2007,
    chapters: 147,
  },
  {
    id: 4,
    title: "Vinland Saga",
    author: "Makoto Yukimura",
    genre: "Adventure",
    rating: "4.8",
    symbol: "VINLAND",
    detail: "A Viking's search for a life beyond revenge.",
    year: 2005,
    chapters: 220,
  },
  {
    id: 5,
    title: "The Climber",
    author: "Shinichi Sakamoto",
    genre: "Drama",
    rating: "4.8",
    symbol: "孤高の人",
    detail: "One man's solitary pursuit of the mountains.",
    year: 2007,
    chapters: 170,
  },
  {
    id: 6,
    title: "20th Century Boys",
    author: "Naoki Urasawa",
    genre: "Mystery",
    rating: "4.8",
    symbol: "20TH",
    detail: "A childhood promise becomes a global mystery.",
    year: 1999,
    chapters: 249,
  },
];

const upcoming = [
  { title: "New chapter updates", note: "Release calendar coming soon" },
  { title: "Upcoming volumes", note: "Publication dates coming soon" },
  { title: "Seasonal picks", note: "Curated reading list coming soon" },
];

const genres = ["Action", "Drama", "Romance", "Fantasy", "Horror", "Mystery"];

type SortTab = "Newest" | "Popular" | "Top Rated";

function MangaCard({ item, index }: { item: Manga; index: number }) {
  const coverStyles = [
    "from-zinc-700 via-zinc-900 to-black",
    "from-neutral-600 via-neutral-900 to-black",
    "from-stone-700 via-neutral-950 to-black",
    "from-slate-700 via-slate-950 to-black",
    "from-zinc-600 via-zinc-950 to-black",
    "from-neutral-700 via-neutral-950 to-black",
  ];

  return (
    <article className="group min-w-0">
      <a href={`/manga/${item.title.toLowerCase().replaceAll(" ", "-")}`} className="block">
        <div
          className={`relative aspect-[2/3] overflow-hidden rounded-md border border-white/[0.08] bg-gradient-to-br ${coverStyles[index % coverStyles.length]} transition duration-200 group-hover:-translate-y-1 group-hover:border-[#A78BFA]/60`}
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.13),transparent_62%)]" />
          <div className="absolute inset-2 border border-white/[0.12]" />
          <div className="relative flex h-full flex-col items-center justify-center p-2 text-center">
            <span className="text-[8px] uppercase tracking-[0.25em] text-white/40">
              Manga collection
            </span>
            <span className="mt-4 break-words text-lg font-bold tracking-widest text-white/90 sm:text-xl">
              {item.symbol}
            </span>
            <span className="mt-3 text-[8px] uppercase tracking-[0.16em] text-white/50">
              {item.genre}
            </span>
            <span className="absolute bottom-3 text-[7px] tracking-[0.25em] text-white/30">
              KAKIDOKI
            </span>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-1 bg-[#A78BFA] opacity-0 transition group-hover:opacity-100" />
        </div>
      </a>

      <div className="mt-2 flex items-start justify-between gap-1.5">
        <div className="min-w-0">
          <a
            href={`/manga/${item.title.toLowerCase().replaceAll(" ", "-")}`}
            className="block truncate text-xs font-semibold text-[#EEEEF2] transition group-hover:text-[#C4B5FD] sm:text-sm"
          >
            {item.title}
          </a>
          <p className="mt-0.5 truncate text-[10px] text-[#85858F] sm:text-xs">
            {item.author}
          </p>
        </div>
        <span className="shrink-0 text-[10px] text-[#C4B5FD] sm:text-xs">
          ★ {item.rating}
        </span>
      </div>
    </article>
  );
}

function RankingList({ items }: { items: Manga[] }) {
  return (
    <ol className="space-y-3">
      {items.map((item, index) => (
        <li key={item.id}>
          <a
            href={`/manga/${item.title.toLowerCase().replaceAll(" ", "-")}`}
            className="group flex items-center gap-3"
          >
            <span className="w-4 shrink-0 text-sm font-semibold tabular-nums text-[#A78BFA]">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="flex h-12 w-9 shrink-0 items-center justify-center rounded bg-[#29282F] text-[8px] font-bold text-white/70">
              {item.symbol.slice(0, 5)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-[#E8E8EC] transition group-hover:text-[#C4B5FD]">
                {item.title}
              </p>
              <p className="mt-1 truncate text-[10px] text-[#85858F]">
                {item.genre}
              </p>
            </div>
            <span className="shrink-0 text-[10px] text-[#C4B5FD]">
              ★ {item.rating}
            </span>
          </a>
        </li>
      ))}
    </ol>
  );
}

export default function Home() {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<SortTab>("Newest");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeGenre, setActiveGenre] = useState("All");

  const filteredManga = useMemo(() => {
    const query = search.trim().toLowerCase();

    let result = manga.filter((item) => {
      const matchesSearch =
        !query ||
        `${item.title} ${item.author} ${item.genre}`
          .toLowerCase()
          .includes(query);

      const matchesGenre =
        activeGenre === "All" ||
        item.genre.toLowerCase().includes(activeGenre.toLowerCase());

      return matchesSearch && matchesGenre;
    });

    if (activeTab === "Top Rated") {
      result = [...result].sort(
        (a, b) => Number(b.rating) - Number(a.rating)
      );
    } else if (activeTab === "Popular") {
      result = [...result].sort((a, b) => b.chapters - a.chapters);
    } else {
      result = [...result].sort((a, b) => b.year - a.year);
    }

    return result;
  }, [search, activeTab, activeGenre]);

  const topRated = [...manga].sort(
    (a, b) => Number(b.rating) - Number(a.rating)
  );

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <main className="min-h-screen bg-[#0D0D0F] text-[#F2F2F4]">
      {/* Slide-out navigation */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50">
          <button
            aria-label="Close navigation"
            onClick={closeSidebar}
            className="absolute inset-0 cursor-default bg-black/70 backdrop-blur-[2px]"
          />
          <aside className="absolute inset-y-0 left-0 flex w-[285px] max-w-[85vw] flex-col border-r border-white/10 bg-[#151518] p-6 shadow-2xl">
            <div className="mb-12 flex items-center justify-between">
              <a
                href="#home"
                onClick={closeSidebar}
                className="text-xl font-black italic tracking-tight"
              >
                KAKIDOKI
              </a>
              <button
                onClick={closeSidebar}
                aria-label="Close menu"
                className="rounded-md px-3 py-2 text-[#A5A5AE] hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>

            <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#777780]">
              Browse
            </p>
            <nav className="space-y-1">
              {[
                ["⌂", "Home", "#home"],
                ["⌕", "Discover", "#catalog"],
                ["▤", "Charts", "#top-rated"],
                ["☆", "My Library", "#library"],
              ].map(([icon, label, href]) => (
                <a
                  key={label}
                  href={href}
                  onClick={closeSidebar}
                  className="flex items-center gap-4 rounded-lg px-4 py-3 text-sm text-[#B8B8C0] transition hover:bg-[#A78BFA]/10 hover:text-[#C4B5FD]"
                >
                  <span className="w-5 text-center text-lg">{icon}</span>
                  {label}
                </a>
              ))}
            </nav>

            <div className="mt-9 border-t border-white/[0.08] pt-6">
              <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#777780]">
                Genres
              </p>
              <div className="grid grid-cols-2 gap-2">
                {genres.map((genre) => (
                  <button
                    key={genre}
                    onClick={() => {
                      setActiveGenre(genre);
                      closeSidebar();
                      document
                        .getElementById("catalog")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="rounded-md border border-white/[0.07] px-3 py-2 text-left text-xs text-[#B8B8C0] transition hover:border-[#A78BFA]/50 hover:text-[#C4B5FD]"
                  >
                    {genre}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-auto border-t border-white/[0.08] pt-5">
              <p className="text-sm font-medium">Kakidoki</p>
              <p className="mt-1 text-xs leading-5 text-[#85858F]">
                A place to discover, track, and talk about manga.
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Top navigation */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#101012]/95 backdrop-blur-xl">
        <div className="flex h-[62px] items-center gap-4 px-4 sm:px-6 lg:px-8">
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
            className="rounded-md border border-white/[0.1] px-3 py-2 text-lg leading-none text-[#D7D7DD] transition hover:border-[#A78BFA]/50 hover:text-[#C4B5FD]"
          >
            ☰
          </button>

          <a
            href="#home"
            className="shrink-0 text-lg font-black italic tracking-tight sm:text-xl"
          >
            KAKIDOKI
          </a>

          <div className="relative ml-auto w-full max-w-[520px]">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#777780]">
              ⌕
            </span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search manga, authors, genres..."
              className="w-full rounded-md border border-white/[0.1] bg-[#19191D] py-2.5 pl-10 pr-4 text-xs text-white outline-none transition placeholder:text-[#707079] focus:border-[#A78BFA]/60 sm:text-sm"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#9999A1] hover:text-white"
              >
                ✕
              </button>
            )}
          </div>

          <button className="hidden shrink-0 rounded-md border border-white/10 px-4 py-2 text-xs font-medium text-[#D8D8DE] transition hover:border-[#A78BFA]/50 hover:text-[#C4B5FD] sm:block">
            Sign in
          </button>
        </div>
      </header>

      <div
        id="home"
        className="mx-auto grid max-w-[1700px] grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_290px] lg:gap-7 lg:px-8"
      >
        {/* Main browsing area */}
        <section className="min-w-0">
          {/* Featured banner */}
          <section className="relative mb-6 overflow-hidden rounded-lg border border-white/[0.08] bg-[#19191E] px-6 py-8 sm:px-9 sm:py-10">
            <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#A78BFA]/[0.07] blur-3xl" />
            <div className="relative max-w-xl">
              <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#B69AFB]">
                This week in manga
              </p>
              <h1 className="font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                Find your next
                <br />
                favorite story.
              </h1>
              <p className="mt-3 max-w-md text-xs leading-6 text-[#A0A0A9] sm:text-sm">
                Explore new releases, revisit community favorites, and keep
                your reading list growing.
              </p>
              <a
                href="#catalog"
                className="mt-5 inline-flex rounded-md bg-[#A78BFA] px-5 py-2.5 text-xs font-semibold text-[#17121F] transition hover:bg-[#BDA8FF]"
              >
                Explore manga <span className="ml-2">→</span>
              </a>
            </div>
          </section>

          {/* Catalog controls */}
          <section id="catalog" className="scroll-mt-24">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 rounded-md border border-white/[0.08] bg-[#17171A] p-1">
                {(["Newest", "Popular", "Top Rated"] as SortTab[]).map(
                  (tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`rounded px-3 py-2 text-[10px] font-semibold transition sm:text-xs ${
                        activeTab === tab
                          ? "bg-[#A78BFA]/20 text-[#C4B5FD]"
                          : "text-[#92929B] hover:text-white"
                      }`}
                    >
                      {tab}
                    </button>
                  )
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] text-[#777780]">
                  {filteredManga.length} titles
                </span>
                {activeGenre !== "All" && (
                  <button
                    onClick={() => setActiveGenre("All")}
                    className="text-[10px] text-[#B69AFB] hover:text-white"
                  >
                    {activeGenre} ×
                  </button>
                )}
              </div>
            </div>

            {filteredManga.length > 0 ? (
              <div className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 sm:gap-x-4 md:grid-cols-5 xl:grid-cols-6">
                {filteredManga.map((item, index) => (
                  <MangaCard key={item.id} item={item} index={index} />
                ))}
              </div>
            ) : (
              <div className="rounded-md border border-white/[0.08] py-16 text-center">
                <p className="text-sm font-medium">No manga found.</p>
                <p className="mt-2 text-xs text-[#85858F]">
                  Try another title, author, or genre.
                </p>
                <button
                  onClick={() => {
                    setSearch("");
                    setActiveGenre("All");
                  }}
                  className="mt-4 text-xs text-[#B69AFB] hover:text-white"
                >
                  Reset filters
                </button>
              </div>
            )}
          </section>

          {/* Genre shortcuts */}
          <section className="mt-10">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold">Browse genres</h2>
              <span className="text-[10px] text-[#777780]">Explore by mood</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {genres.map((genre) => (
                <button
                  key={genre}
                  onClick={() => {
                    setActiveGenre(genre);
                    document
                      .getElementById("catalog")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className={`rounded-md border px-3 py-2 text-[10px] transition ${
                    activeGenre === genre
                      ? "border-[#A78BFA]/50 bg-[#A78BFA]/15 text-[#C4B5FD]"
                      : "border-white/[0.09] bg-[#17171A] text-[#A0A0A9] hover:border-[#A78BFA]/40 hover:text-white"
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>
          </section>
        </section>

        {/* Right information rail */}
        <aside className="space-y-5">
          <section
            id="top-rated"
            className="scroll-mt-24 rounded-lg border border-white/[0.08] bg-[#141417] p-4"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xs font-bold uppercase tracking-wide">
                Top rated
              </h2>
              <span className="text-[10px] text-[#A78BFA]">All time</span>
            </div>
            <RankingList items={topRated.slice(0, 5)} />
          </section>

          <section className="rounded-lg border border-white/[0.08] bg-[#141417] p-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xs font-bold uppercase tracking-wide">
                Most reviewed
              </h2>
              <span className="text-[10px] text-[#A78BFA]">Community</span>
            </div>
            <RankingList
              items={[...manga].sort((a, b) => b.chapters - a.chapters).slice(0, 4)}
            />
            <p className="mt-3 border-t border-white/[0.07] pt-3 text-[10px] leading-4 text-[#777780]">
              Sample ordering for now. Real review counts will come from the
              community database.
            </p>
          </section>

          <section className="rounded-lg border border-white/[0.08] bg-[#141417] p-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xs font-bold uppercase tracking-wide">
                Upcoming
              </h2>
              <span className="text-[10px] text-[#A78BFA]">Soon</span>
            </div>
            <div className="space-y-3">
              {upcoming.map((item, index) => (
                <div key={item.title} className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-[#24222B] text-xs font-semibold text-[#B69AFB]">
                    0{index + 1}
                  </div>
                  <div className="min-w-0"> 
                    <p className="text-xs font-medium text-[#E5E5EA]">
                      {item.title}
                    </p>
                    <p className="mt-1 text-[10px] text-[#777780]">
                      {item.note}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section
            id="library"
            className="rounded-lg border border-dashed border-white/[0.12] p-4"
          >
            <p className="text-xs font-semibold">Your library</p>
            <p className="mt-2 text-[11px] leading-5 text-[#85858F]">
              Your reading list, progress, and favorites will live here once
              accounts are connected.
            </p>
            <span className="mt-3 inline-block text-[10px] text-[#B69AFB]">
              Coming soon
            </span>
          </section>
        </aside>
      </div>

      <footer className="border-t border-white/[0.07] px-5 py-6 text-center text-[10px] text-[#686870]">
        KAKIDOKI — Made for the love of manga.
      </footer>
    </main>
  );
}
