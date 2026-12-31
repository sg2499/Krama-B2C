/**
 * The menu of Krama Control, the outline's and the real one: what a place is,
 * and which one you are in. It knows no place by name.
 */
export type Page = { href: string; label: string; count?: number };
export type Place = {
  label: string;
  /** Where pressing it goes: its own page, or the first of its pages. */
  href: string;
  count?: number;
  /** It comes before everything else, so its count is gold. */
  first?: boolean;
  /** Its pages. They show while you are in one of them, and always in the menu
   *  of a narrow window. */
  pages?: Page[];
};

export const isAt = (path: string, href: string): boolean => path === href || path.startsWith(`${href}/`);
/** Whether this address is in this place. */
export const holds = (place: Place, path: string): boolean => (place.pages ? place.pages.some((p) => isAt(path, p.href)) : isAt(path, place.href));
