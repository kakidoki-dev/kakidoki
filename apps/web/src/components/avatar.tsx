export default function Avatar({
  name,
  url,
  className = "h-10 w-10",
}: {
  name: string;
  url: string | null;
  className?: string;
}) {
  return url ? (
    <img
      src={url}
      alt=""
      className={`${className} shrink-0 rounded-full border border-ink/10 object-cover`}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`${className} flex shrink-0 items-center justify-center rounded-full bg-accent font-bold text-black`}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
