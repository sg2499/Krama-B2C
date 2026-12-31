/**
 * One thing open at a time on a page of things to look at. Which one is settled
 * by its key when it is opened, and only a person changes it: a decision, an
 * undo, another tab or a new message never puts another child's words under the
 * buttons. If it is gone, nothing else opens in its place.
 */
export type Reviewed = { key: string; done: unknown };

/** The one a link names: "#m-abc-3". Any other end of an address, like the
 *  "#main" that Skip to the Page leaves, names nothing. */
export const keyIn = (hash: string): string | null => /^#([a-z]-.+)$/.exec(hash)?.[1] ?? null;

/** When the page opens: the first that waits. With none waiting, nothing. */
export const firstOpen = (items: readonly Reviewed[]): string | null => items.find((i) => !i.done)?.key ?? null;

export type Around<T> = {
  waiting: T[];
  done: T[];
  /** Undefined when nothing is open, or when the open one is gone. */
  item: T | undefined;
  /** The list it stands in now, and where. The arrows stay inside that list. */
  group: T[];
  at: number;
  before: string | null;
  next: string | null;
  /** The next to open once this one is done: never offered while it waits. */
  onward: string | null;
};
export function around<T extends Reviewed>(items: readonly T[], key: string | null): Around<T> {
  const waiting = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);
  const item = items.find((i) => i.key === key);
  const group = item?.done ? done : waiting;
  const at = item ? group.indexOf(item) : -1;
  return {
    waiting,
    done,
    item,
    group,
    at,
    before: item && at > 0 ? group[at - 1]!.key : null,
    next: item && at < group.length - 1 ? group[at + 1]!.key : null,
    onward: item && !item.done ? null : (waiting[0]?.key ?? null),
  };
}
