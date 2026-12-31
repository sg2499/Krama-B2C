/** What the Courses page is told by the server, and the words it says it in. */
export type Enough = { asWritten: number; asWrittenAndAlike: number; moved: number; movedAndAlike: number };
export type Report = {
  course: string;
  /** This course was never loaded before. */
  first: boolean;
  stops: string[];
  inFile: number;
  usable: number;
  inUseBefore: number;
  new: number;
  changed: number;
  same: number;
  takenBack: number;
  outOfUse: number;
  notApproved: number;
  placesMoved: number;
  lists: Record<string, number>;
  changes: boolean;
  skills: number;
  enough: Enough;
};
export type Load = {
  id: number;
  state: "read" | "tried" | "loaded";
  course: string;
  file: string;
  readBy: string;
  readAt: string;
  loadedBy: string | null;
  loadedAt: string | null;
  report: Report;
};
export type ChapterRow = {
  id: number;
  code: string;
  number: number;
  title: string;
  questions: number;
  takenBack: number;
  skills: number;
  enough: number;
  enoughAsWritten: number;
  isOpen: boolean;
  signedOffAt: string | null;
  /** Different in the last file from what is signed off. */
  changes: number;
  /** Skills without enough signed-off questions. */
  short: number;
};
export type CoursesPage = {
  courses: { id: number; name: string; chapters: ChapterRow[] }[];
  waiting: Load | null;
  last: Load | null;
  /** How many questions one child may need in a skill. */
  needed: number;
};

export const FILE_AT = "/api/control/courses/file";

/** "7,453" and "1,00,000", the same on every device. */
export const count = (n: number): string => String(n).replace(/\B(?=(?:\d{2})*\d{3}$)/g, ",");
export const questions = (n: number): string => `${count(n)} ${n === 1 ? "question" : "questions"}`;

type List = { name: string; title: string; line: string };

/** What the file does here. In this order, the ones a child would notice first. */
export const CHANGES: readonly List[] = [
  { name: "taken back", title: "Taken Back", line: "They were sent back in Curriculum Studio, so they are taken back here too, at once." },
  { name: "still taken back", title: "Still Taken Back", line: "They were taken back here before, and no file can bring a question back." },
  { name: "changed", title: "Changed", line: "Each one gets a new version. The old words are kept." },
  { name: "gone", title: "No Longer in the File", line: "Nothing is deleted. They are left out of what can be signed off next." },
  { name: "in use again", title: "In Use Again", line: "They were left out before, and this file has them." },
  { name: "left out", title: "Left Out", line: "They can’t be used without a teacher, or the marking can’t work with them." },
  { name: "names", title: "Titles and Links", line: "A new title is used at once, everywhere." },
];

/** What a person should look at. None of it stops a load. */
export const WORTH_A_LOOK: readonly List[] = [
  { name: "same as one sent back", title: "The Same as One Sent Back", line: "What was wrong with the one is probably wrong with this one." },
  { name: "label", title: "An Author’s Label Shows", line: "A child would read “practice variation 13:” or “Drill 1:” before the question." },
  { name: "repeat", title: "Asked Twice", line: "The same question in the same skill. A repeat is never given to a child." },
  { name: "answer in question", title: "The Answer Is in the Question", line: "Nothing is left for the child to find." },
  { name: "answer in hint", title: "The Answer Is in the Hint", line: "The hint should help, not tell." },
  { name: "not simplest", title: "Simplest Form Isn’t Demanded", line: "The question asks for it, and an answer that isn’t is marked right." },
  { name: "no picture", title: "A Picture Is Missing", line: "The question was planned with a picture, and it has none." },
];

/** The numbers at the top of a report, without the ones that say nothing. */
export function numbersOf(r: Report): { name: string; value: number }[] {
  return [
    { name: "In the File", value: r.inFile },
    { name: "Can Be Used", value: r.usable },
    { name: "New", value: r.new },
    ...(r.first ? [] : [{ name: "Unchanged", value: r.same }]),
    ...(r.notApproved ? [{ name: "Not Approved Yet", value: r.notApproved }] : []),
    ...(r.placesMoved ? [{ name: "Moved to Another Step", value: r.placesMoved }] : []),
  ];
}

/** The three steps of a file, from what the server says about it and nothing
 *  else. A lost answer changes none of them until the server has been asked. */
export type FileStep = { name: "Read" | "Dry Run" | "Load"; line: string; is: "done" | "next" | "later" | "stopped" };
export function stepsOf(file: Pick<Load, "state" | "report">): FileStep[] {
  const { stops, changes } = file.report;
  const tried = file.state === "tried";
  const goes = !stops.length && changes;
  return [
    { name: "Read", line: stops.length ? "Can’t be loaded" : changes ? "Done" : "Nothing new", is: stops.length ? "stopped" : "done" },
    { name: "Dry Run", line: !goes ? "" : tried ? "Went well" : "Next", is: !goes ? "later" : tried ? "done" : "next" },
    { name: "Load", line: goes && tried ? "Next" : "", is: goes && tried ? "next" : "later" },
  ];
}

// --- the file, before it is sent --------------------------------------------------

/** As long as the server will read (backend/app/courses/file.py). */
export const LONGEST_FILE = 40 * 1024 * 1024;
const OTHER_FILE = "That isn’t the file the export wrote. Its name ends with twelve letters and numbers, and then .json.";
const CHANGED = "This file was changed after the export wrote it, so nothing was sent. Run the export again and choose the new file.";
const OLD_BROWSER = "This browser is too old to send the file. Use a newer Chrome, Edge, Firefox or Safari.";

/** The start of the file's own fingerprint, which the export put into its name. A
 *  browser that saves it twice adds " (1)". */
export const markIn = (name: string): string | null => /_([0-9a-f]{12})(?: ?\(\d+\))?\.json$/.exec(name)?.[1] ?? null;

export async function packToSend(file: File): Promise<{ ok: true; packed: Blob } | { ok: false; message: string }> {
  const mark = markIn(file.name);
  if (!mark || file.size > LONGEST_FILE) return { ok: false, message: OTHER_FILE };
  if (typeof CompressionStream === "undefined" || !globalThis.crypto?.subtle) return { ok: false, message: OLD_BROWSER };
  const whole = await file.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", whole));
  const own = [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (!own.startsWith(mark)) return { ok: false, message: CHANGED };
  const packed = await new Response(new Blob([whole]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
  return { ok: true, packed: new Blob([packed], { type: "application/gzip" }) };
}
