export const isExternalHref = (href: string) => /^https?:\/\//i.test(href);

/** Navigates within the app, or loads a full URL. */
export function goTo(navigate: (to: string, opts?: { replace?: boolean }) => void, href: string, opts?: { replace?: boolean }) {
  if (!isExternalHref(href)) return navigate(href, opts);
  if (opts?.replace) window.location.replace(href);
  else window.location.assign(href);
}
