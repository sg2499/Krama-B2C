import type { BuddyChoice } from "./types";

/**
 * A parent's yes or no to the Buddy, on its way from joining to the child's
 * screens. Those are two separate parts of the site, so it waits here, in the
 * page's memory: never in the address, where anyone could change it. It is let
 * go only once the child's side has kept it.
 */
let waiting: BuddyChoice | null = null;

export const handOver = (choice: BuddyChoice): void => {
  waiting = choice;
};
export const handed = (): BuddyChoice | null => waiting;
export const received = (): void => {
  waiting = null;
};
