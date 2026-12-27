// The page somebody opened while signed out. After signing in they go on there.
export const NEXT_PAGE = "next";

// Comes from the address, so it may only name a page of this app and never another site.
export const toNextPage = (value: unknown) => (typeof value === "string" && /^\/[\w-]+(\/[\w-]+)*$/.test(value) ? value : "/");
