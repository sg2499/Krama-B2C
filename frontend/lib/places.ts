/** Which of a child's pages fill the whole window. The others keep a column in
 *  the middle. The bar at the top, the strip above it and the round button at
 *  the side all ask here, so they can't disagree. */

/** A step of a skill: the room a question is asked in. */
export const isRoom = (path: string): boolean => path.startsWith("/step/");

export const isWhole = (path: string): boolean => ["/today", "/welcome", "/learn", "/buddy", "/progress"].includes(path) || ["/learn/", "/skill/", "/lesson/", "/proof/"].some((p) => path.startsWith(p)) || isRoom(path);

/** The skill a page is about, from its address. */
export const skillIn = (path: string): string | null => /^\/(?:skill|lesson|step|recovery)\/([^/]+)/.exec(path)?.[1] ?? null;
