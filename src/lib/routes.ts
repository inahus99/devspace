import type { SearchResultType } from "@shared/types";

export type WorkspaceTab = "contents" | "overview" | "resources" | "files" | "activities" | "dsa" | "lld";

const paths = {
  dashboard: () => "/",
  workspaces: () => "/workspaces",
  workspace: (id: string, opts?: { tab?: WorkspaceTab; folder?: string | null }) => {
    const sp = new URLSearchParams();
    if (opts?.tab) sp.set("tab", opts.tab);
    if (opts?.folder) sp.set("folder", opts.folder);
    const q = sp.toString();
    return `/w/${id}${q ? `?${q}` : ""}`;
  },
  dsa: (id: string) => `/dsa/${id}`,
  lld: (id: string) => `/lld/${id}`,
  book: (id: string) => `/books/${id}`,
  bookReader: (id: string) => `/books/${id}/read`,
  resources: (opts?: { highlight?: string }) => (opts?.highlight ? `/resources?highlight=${opts.highlight}` : "/resources"),
  books: () => "/books",
  /** The daily plan lives in the calendar's Day view. */
  planner: (date?: string) => (date ? `/calendar?view=day&date=${date}` : "/calendar?view=day"),
  calendar: (opts?: { view?: "month" | "week" | "day"; date?: string }) => {
    const sp = new URLSearchParams();
    if (opts?.view) sp.set("view", opts.view);
    if (opts?.date) sp.set("date", opts.date);
    const q = sp.toString();
    return `/calendar${q ? `?${q}` : ""}`;
  },
  analytics: () => "/analytics",
  settings: () => "/settings",
};

/** Addresses of every page. */
export const routes = paths;

export function contentHref(
  type: SearchResultType | "book",
  id: string,
  workspaceId?: string | null,
): string {
  switch (type) {
    case "workspace":
      return routes.workspace(id);
    case "folder":
      return workspaceId ? routes.workspace(workspaceId, { folder: id }) : routes.workspaces();
    case "note":
    case "snippet":
      // Notes and code snippets were removed.
      return routes.dashboard();
    case "dsa":
      return routes.dsa(id);
    case "lld":
      return routes.lld(id);
    case "resource":
      return routes.resources({ highlight: id });
    case "book":
      return routes.book(id);
  }
}
