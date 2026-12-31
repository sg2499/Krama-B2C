// The Courses page of Krama Control: the file before it is sent, and the words for a report.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { CHANGES, LONGEST_FILE, WORTH_A_LOOK, count, markIn, numbersOf, packToSend, questions } from "../../.test-build/lib/desk/courses.mjs";

const server = (f) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "backend", "app", f), "utf8");
const words = '{"format": 1, "stem": "₹ and é"}';
const mark = createHash("sha256").update(words).digest("hex").slice(0, 12);
const file = (name, inside = words) => new File([inside], name);

describe("the file, before it is sent", () => {
  test("its name holds the start of its own fingerprint", () => {
    assert.equal(markIn("cbse_class_5_mathematics_0123456789ab.json"), "0123456789ab");
    assert.equal(markIn("x_0123456789ab (1).json"), "0123456789ab");
    for (const other of ["x.json", "x_0123456789ab.json.sha256", "x_0123456789a.json", "x_0123456789abc.json", "0123456789ab.json", ""]) assert.equal(markIn(other), null, other);
  });
  test("the right file arrives whole, and much smaller", async () => {
    const long = words.repeat(5000);
    const its = createHash("sha256").update(long).digest("hex").slice(0, 12);
    const got = await packToSend(file(`c_${its}.json`, long));
    assert.ok(got.ok);
    assert.equal(got.packed.type, "application/gzip");
    assert.ok(got.packed.size < long.length / 10);
    assert.equal(gunzipSync(Buffer.from(await got.packed.arrayBuffer())).toString(), long);
  });
  test("one letter changed, and it stays here", async () => {
    const got = await packToSend(file(`c_${mark}.json`, words.replace("1", "2")));
    assert.equal(got.ok, false);
    assert.match(got.message, /changed after the export wrote it, so nothing was sent/);
  });
  test("another file stays here", async () => {
    assert.match((await packToSend(file("notes.json"))).message, /isn’t the file the export wrote/);
    const huge = file(`c_${mark}.json`);
    Object.defineProperty(huge, "size", { value: LONGEST_FILE + 1 });
    assert.equal((await packToSend(huge)).ok, false);
  });
  test("an old browser says so", async () => {
    const was = globalThis.CompressionStream;
    delete globalThis.CompressionStream;
    try {
      assert.match((await packToSend(file(`c_${mark}.json`))).message, /too old/);
    } finally {
      globalThis.CompressionStream = was;
    }
  });
});

describe("the page and the server say the same", () => {
  test("every list the server can send has a title and a line, and no other has (T9)", () => {
    const sends = new Set([...server("courses/report.py").matchAll(/lines\["([^"]+)"\]/g)].map(([, name]) => name));
    // The ones a wording tells by itself are named where they are found.
    for (const [, name] of /def worth_a_look[^]*?found = \{([^]*?)\}/.exec(server("courses/wording.py"))[1].matchAll(/"([^"]+)":/g)) sends.add(name);
    const said = [...CHANGES, ...WORTH_A_LOOK].map((l) => l.name);
    assert.ok(sends.size > 10);
    assert.deepEqual([...sends].sort(), [...said].sort());
    for (const l of [...CHANGES, ...WORTH_A_LOOK]) assert.ok(l.title && l.line.endsWith("."), l.name);
  });
  test("the longest file is the same on both sides", () => {
    const [, times] = /^LONGEST_FILE = (\d+) \* 1024 \* 1024$/m.exec(server("courses/file.py"));
    assert.equal(LONGEST_FILE, Number(times) * 1024 * 1024);
  });
  test("every number the page reads is one the server sends", () => {
    const sent = server("courses/report.py");
    const type = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "..", "lib", "desk", "courses.ts"), "utf8");
    const [, body] = /export type Report = \{([^]*?)\n\};/.exec(type);
    const fields = [...body.matchAll(/^ {2}(\w+):/gm)].map(([, f]) => f);
    assert.ok(fields.length > 14);
    for (const f of fields) assert.ok(sent.includes(`"${f}":`), f);
  });
});

describe("the words", () => {
  const report = { inFile: 44, usable: 43, new: 1, changed: 0, same: 42, first: false, notApproved: 1, placesMoved: 0 };
  test("a number that says nothing is not shown", () => {
    assert.deepEqual(numbersOf(report).map((n) => n.name), ["In the File", "Can Be Used", "New", "Unchanged", "Not Approved Yet"]);
    assert.deepEqual(numbersOf({ ...report, first: true, notApproved: 0, placesMoved: 5 }).map((n) => n.name), ["In the File", "Can Be Used", "New", "Moved to Another Step"]);
  });
  test("one question, two questions, seven thousand", () => {
    assert.deepEqual([questions(1), questions(2), questions(7453), count(0), count(123), count(100000), count(1234567)], ["1 question", "2 questions", "7,453 questions", "0", "123", "1,00,000", "12,34,567"]);
  });
});
