const PLACEHOLDER_ORIGIN = "http://redirect.invalid";

// Browsers treat "/\host" and "//host" as another site, so resolve the value
// the way a browser would and only accept paths that stay on this origin.
export function safeRedirectPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/")) return "/";

  let url: URL;

  try {
    url = new URL(value, PLACEHOLDER_ORIGIN);
  } catch {
    return "/";
  }

  if (url.origin !== PLACEHOLDER_ORIGIN || url.pathname.startsWith("//")) {
    return "/";
  }

  return `${url.pathname}${url.search}${url.hash}`;
}
