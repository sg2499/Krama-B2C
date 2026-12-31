// Krama Control in the new look, 30 Dec 2026. What is open is chosen by a person
// and by nothing else, a worrying message is in view on every page, and no name
// Krama knows is in a list.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { CONTROL_PAGES, placesOf } from "../../.test-build/lib/control/pages.mjs";
import { around, firstOpen, keyIn } from "../../.test-build/lib/control/oneOpen.mjs";
import { DESK_PAGES } from "../../.test-build/lib/desk/pages.mjs";
import { stepsOf } from "../../.test-build/lib/desk/courses.mjs";
import { placesFor } from "../../.test-build/lib/desk/staff.mjs";
import { holds, isAt } from "../../.test-build/lib/menu.mjs";
import { OTHER_FLAGS, OTHER_REPORTS } from "../../.test-build/lib/sample/families.mjs";

const root = new URL("../../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const under = (dir) => readdirSync(new URL(dir, root)).map((f) => `${dir}/${f}`);
const lines = (places) => places.flatMap((p) => (p.pages ? [p, ...p.pages] : [p]));

describe("one thing open at a time", () => {
  const i = (key, done = null) => ({ key, done });
  const list = [i("a"), i("b"), i("c"), i("x", 1), i("y", 1)];
  test("the page opens on the first that waits, and on nothing when none does", () => {
    assert.equal(firstOpen(list), "a");
    assert.equal(firstOpen([i("x", 1), i("b")]), "b");
    assert.equal(firstOpen([i("x", 1)]), null);
    assert.equal(firstOpen([]), null);
  });
  test("a link names one by its key, and nothing else at the end of an address does", () => {
    assert.deepEqual(["#m-abc-3", "#d-abc-P5-AREA-04", "#r-1", "#q-3"].map(keyIn), ["m-abc-3", "d-abc-P5-AREA-04", "r-1", "q-3"]);
    for (const other of ["", "#", "#main", "#m-", "m-abc-3"]) assert.equal(keyIn(other), null, other);
    const view = read("lib/control/view.ts");
    for (const start of ["`m-${", "`d-${"]) assert.ok(view.includes(start), start);
    for (const { key } of [...OTHER_FLAGS, ...OTHER_REPORTS]) assert.equal(keyIn(`#${key}`), key);
  });
  test("a decision leaves it open, among what is done, with the next one offered", () => {
    const now = around([i("a", 1), i("b"), i("c")], "a");
    assert.deepEqual([now.item.key, now.group.map((x) => x.key), now.at, now.onward], ["a", ["a"], 0, "b"]);
  });
  test("a new message in front of it, or another tab's decision, doesn't change which one is open", () => {
    assert.equal(around([i("new"), ...list], "b").item.key, "b");
    assert.equal(around([i("a", 1), i("b", 1), i("c")], "b").item.key, "b");
  });
  test("one that is gone opens no other in its place, but the next can be asked for", () => {
    const now = around(list, "gone");
    assert.deepEqual([now.item, now.at, now.before, now.next, now.onward], [undefined, -1, null, null, "a"]);
    assert.equal(around([i("x", 1)], "gone").onward, null);
  });
  test("the arrows stay inside its own list, and stop at the ends", () => {
    const ways = (key) => { const { before, next } = around(list, key); return [before, next]; };
    assert.deepEqual(["a", "b", "c", "x", "y"].map(ways), [[null, "b"], ["a", "c"], ["b", null], [null, "y"], ["x", null]]);
  });
  test("while one waits, the next is not offered", () => assert.equal(around(list, "b").onward, null));
  test("the page uses these and works nothing out for itself, and each one is drawn afresh", () => {
    const page = read("components/control/Review.tsx");
    assert.match(page, /useState<string \| null>\(\(\) => firstOpen\(items\)\)/);
    assert.match(page, /now: around\(items, key\)/);
    assert.doesNotMatch(page, /\.(?:find|filter)\(\(\w\) => !/);
    assert.match(page, /<article key=\{item\.key\}/);
    // Only the link, a press, and nothing else, may change which one is open.
    assert.equal([...page.matchAll(/setKey\(/g)].length, 2);
    // A decision never moves on by itself: only the lists, the arrows and "Open the Next One" ask for another.
    assert.equal([...page.matchAll(/one\.choose\(/g)].length, 1);
    assert.equal([...page.matchAll(/(?<!\.)\bchoose\(/g)].length, 4);
  });
  test("a list never holds a name Krama knows, even of one that was opened with a reason", () => {
    const shorts = [...read("components/control/Review.tsx").matchAll(/short: \(\w\) => \((.*)\),/g)].map((m) => m[1]);
    assert.equal(shorts.length, 3);
    for (const s of shorts) {
      assert.doesNotMatch(s, /isOpen|\.child\b|\.parent\b/);
      if (/\.wrote/.test(s)) assert.match(s, /words\(\w\.wrote, \w\.family, false\)/);
    }
  });
});

test("what the pages about danger must always say", () => {
  const page = read("components/control/Review.tsx");
  for (const said of ["Until then, don’t contact the family from here.", "An empty page doesn’t mean that every child is safe.", "This records, with today’s date, that Krama knew. It can’t be undone.", "What came before stays."]) assert.ok(page.includes(said), said);
  assert.match(page, /<CantRead \/>[\s\S]*<CantRead \/>[\s\S]*<CantRead \/>/);
  assert.match(read("components/control/ControlToday.tsx"), /<CantRead \/>/);
});

test("outside Krama Control, a new page of the way in is read from its name", () => {
  const parts = read("components/desk/Parts.tsx");
  assert.match(parts, /useEffect\(\(\) => heading\.current\?\.focus\(\), \[title\]\)/);
  assert.match(parts, /<h1 ref=\{heading\} tabIndex=\{-1\}/);
});

describe("the menu", () => {
  const some = placesOf((k) => ({ worry: 2, reply: 0, dispute: 3, waiting: 1 })[k]);
  test("seven places, and Worrying Messages on its own line in all of them", () => {
    assert.deepEqual(some.map((p) => p.label), ["Today", "Worrying Messages", "To Review", "Families", "Learning", "Settings", "Change History"]);
    assert.deepEqual([some[1].count, some[1].first, some[1].pages], [2, true, undefined]);
  });
  test("To Review counts both, and opens the one with something in it", () => {
    assert.deepEqual([some[2].count, some[2].href], [3, "/control/review/questions"]);
    assert.equal(placesOf(() => 0)[2].href, "/control/review/replies");
  });
  test("every page of Control can be reached from it", () => {
    const open = lines(some).map((p) => p.href);
    for (const page of CONTROL_PAGES.filter((p) => p !== "/control")) assert.ok(open.some((href) => isAt(page, href)), page);
    for (const p of some) assert.ok(!p.pages || p.pages.some((x) => x.href === p.href), p.label);
  });
  test("one place holds an address, and only one", () => {
    for (const page of CONTROL_PAGES.filter((p) => p !== "/control")) assert.equal(some.filter((p) => holds(p, page)).length, 1, page);
    assert.ok(!holds(some[0], "/control/today-not"));
  });
  test("the real Control shows each role its own places, and no other", () => {
    const of = (...roles) => lines(placesFor({ roles })).map((p) => p.href);
    // One chapter and one skill are opened from Courses, not from the menu.
    const all = DESK_PAGES.filter((p) => !["/desk", "/desk/first-time"].includes(p) && !p.includes("["));
    assert.deepEqual([...new Set(of("owner"))].sort(), [...all].sort());
    assert.deepEqual([...new Set(of("academic reviewer"))], ["/desk/courses", "/desk/your-sign-in"]);
    assert.deepEqual(of("message reader"), ["/desk/your-sign-in"]);
    assert.deepEqual(of("message reader", "owner"), of("owner"));
  });
});

describe("the three steps of a file", () => {
  const file = (state, stops, changes) => ({ state, report: { stops, changes } });
  const seen = (f) => stepsOf(f).map((s) => [s.is, s.line]);
  test("just read", () => assert.deepEqual(seen(file("read", [], true)), [["done", "Done"], ["next", "Next"], ["later", ""]]));
  test("tried", () => assert.deepEqual(seen(file("tried", [], true)), [["done", "Done"], ["done", "Went well"], ["next", "Next"]]));
  test("one that can't be loaded offers no next step, whatever its state", () => {
    for (const state of ["read", "tried"]) assert.deepEqual(seen(file(state, ["x"], true)), [["stopped", "Can’t be loaded"], ["later", ""], ["later", ""]]);
  });
  test("nothing new", () => {
    for (const state of ["read", "tried"]) assert.deepEqual(seen(file(state, [], false)), [["done", "Nothing new"], ["later", ""], ["later", ""]]);
  });
  test("a button is there only for the step that is next", () => {
    const page = read("components/desk/Courses.tsx");
    assert.match(page, /const ready = !report\.stops\.length && report\.changes;/);
    for (const state of ["read", "tried"]) assert.match(page, new RegExp(`\\{ready && file\\.state === "${state}" \\?`));
  });
});

describe("its styles", () => {
  const css = read("app/control.css");
  test("they are loaded by Control's two layouts and by nothing else", () => {
    const loads = ["app/control/layout.tsx", "app/desk/layout.tsx"];
    for (const f of loads) assert.match(read(f), /import "@\/app\/control\.css";/, f);
    assert.doesNotMatch(read("app/globals.css") + read("app/layout.tsx") + read("app/look.css"), /control\.css/);
  });
  test("all of them stand in the same layer as the home's, so a class on an element wins", () => {
    assert.match(css.trim(), /^@layer components \{[\s\S]*\}$/);
    assert.equal(css.match(/@layer/g).length, 1);
  });
  test("no child's screen uses one, and no name is used that isn't there", () => {
    for (const f of ["components/buddy", "components/path", "components/shell", "components/ui", "components/public"].flatMap(under).filter((f) => f.endsWith(".tsx"))) assert.doesNotMatch(read(f), /\bkc-/, f);
    const named = new Set([...css.matchAll(/\.(kc(?:-[a-z]+)*)/g)].map((m) => m[1]));
    for (const f of ["components/control", "components/desk"].flatMap(under)) for (const [name] of read(f).matchAll(/(?<![-\w])kc(?:-[a-z]+)+(?![-\w])/g)) assert.ok(named.has(name), `${f}: ${name}`);
  });
});

test("the totals on Today are the same list that is under them, and none is hidden at nought", () => {
  const today = read("components/control/ControlToday.tsx");
  assert.match(today, /const list = needs\(view\);\s*const kinds = KINDS\.map\(\(k\) => \(\{ \.\.\.k, waiting: list\.filter\(\(n\) => n\.kind === k\.kind\) \}\)\);/);
  assert.match(today, /count: waiting\.length, first: kind === "worry"/);
  assert.match(read("components/control/Look.tsx"), /<span className="kc-total-number">\{count\}<\/span>/);
  assert.match(today, /doesn’t mean that every child is safe/);
});
