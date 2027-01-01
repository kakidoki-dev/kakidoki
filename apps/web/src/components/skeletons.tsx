const block = "animate-pulse rounded-lg bg-ink/5 motion-reduce:animate-none";

export function ShelfSkeleton({ cards = 8 }: { cards?: number }) {
  return (
    <section className="mx-auto max-w-[1680px] px-6 pb-12">
      <div className={`${block} mb-5 h-7 w-40`} />
      <div className="flex gap-4 overflow-hidden pb-4">
        {Array.from({ length: cards }, (_, index) => (
          <div key={index} className="w-36 shrink-0 sm:w-44">
            <div className={`${block} aspect-[2/3]`} />
            <div className={`${block} mt-3 h-4 w-4/5`} />
          </div>
        ))}
      </div>
    </section>
  );
}

export function GridSkeleton({ cards = 18 }: { cards?: number }) {
  return (
    <div className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {Array.from({ length: cards }, (_, index) => (
        <div key={index}>
          <div className={`${block} aspect-[2/3]`} />
          <div className={`${block} mt-3 h-4 w-4/5`} />
          <div className={`${block} mt-2 h-3 w-1/2`} />
        </div>
      ))}
    </div>
  );
}

export function MediaSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className={`${block} h-4 w-32`} />
      <div className="mt-8 grid gap-10 md:grid-cols-[280px_1fr]">
        <div className={`${block} aspect-[2/3]`} />
        <div>
          <div className={`${block} h-4 w-20`} />
          <div className={`${block} mt-4 h-10 w-3/4`} />
          <div className={`${block} mt-6 h-7 w-52`} />
          <div className={`${block} mt-10 h-40`} />
        </div>
      </div>
      <div className={`${block} mt-10 h-24`} />
    </div>
  );
}

export function PanelSkeleton({ panels = 3 }: { panels?: number }) {
  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <div className={`${block} h-10 w-72`} />
      {Array.from({ length: panels }, (_, index) => (
        <div key={index} className={`${block} mt-6 h-32`} />
      ))}
    </div>
  );
}

export function LoadingLabel({ children }: { children: string }) {
  return (
    <p role="status" className="sr-only">
      {children}
    </p>
  );
}
