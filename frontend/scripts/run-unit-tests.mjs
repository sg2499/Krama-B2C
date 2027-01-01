#!/usr/bin/env node
/**
 * Runs the unit tests: npm test
 *
 * Each module in UNITS is transpiled on its own to .test-build/ and the tests
 * in tests/unit import that copy, so no test framework is needed. A listed
 * module may only load other listed modules when it runs; anything else is
 * refused by name. Every result is then checked a second time, so a test file
 * that gave no test fails the run (scripts/unit-test-results.mjs).
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import { findProblems } from "./unit-test-results.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BUILD = join(ROOT, ".test-build");
const TESTS = join(ROOT, "tests", "unit");

// Source file -> the tests that cover it live in tests/unit/<name>.test.mjs.
const UNITS = [
  "lib/dates.ts",
  "lib/path.ts",
  "lib/sampleMarking.ts",
  "lib/week.ts",
  "lib/weekView.ts",
  "lib/recovery.ts",
  "lib/book.ts",
  "lib/proofView.ts",
  "lib/lines.ts",
  "lib/hurt.ts",
  "lib/listening.ts",
  "lib/memory.ts",
  "lib/chips.ts",
  "lib/openNow.ts",
  "lib/buddy.ts",
  "lib/copy.ts",
  "lib/today.ts",
  "lib/climb.ts",
  "lib/todayView.ts",
  "lib/gold.ts",
  "lib/places.ts",
  "lib/menu.ts",
  "lib/sample/questions.ts",
  "lib/sample/course.ts",
  "lib/learnView.ts",
  "lib/sample/family.ts",
  "lib/forEveryone.ts",
  "lib/talk.ts",
  "lib/home.ts",
  "lib/handOver.ts",
  "lib/plain.ts",
  "lib/kept.ts",
  "lib/public.ts",
  "lib/publicPages.ts",
  "lib/stepsForParents.ts",
  "lib/sample/joining.ts",
  "lib/join.ts",
  "lib/weKeep.ts",
  "lib/sample/families.ts",
  "lib/control/record.ts",
  "lib/control/course.ts",
  "lib/control/settings.ts",
  "lib/control/insights.ts",
  "lib/control/words.ts",
  "lib/control/view.ts",
  "lib/control/pages.ts",
  "lib/control/oneOpen.ts",
  "lib/faults.ts",
  "lib/desk/pages.ts",
  "lib/ask.ts",
  "lib/desk/ask.ts",
  "lib/home/ask.ts",
  "lib/home/child.ts",
  "lib/home/pages.ts",
  "lib/desk/courses.ts",
  "lib/desk/chapter.ts",
  "lib/reason.ts",
  "lib/desk/staff.ts",
];

/**
 * Every module this transpiled file would load when run, as
 * { specifier, start, end } with the positions of the text between the
 * quotes. Read from the syntax tree rather than matched as text, so a
 * string or a comment that merely contains the word "from" is not mistaken
 * for an import, and `import "x"` and `import("x")` are not missed.
 */
function runtimeImports(fileName, code) {
  const tree = ts.createSourceFile(fileName, code, ts.ScriptTarget.ES2022, true, ts.ScriptKind.JS);
  const found = [];
  const record = (literal) => found.push({ specifier: literal.text, start: literal.getStart(tree) + 1, end: literal.getEnd() - 1 });
  const visit = (node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
      record(node.moduleSpecifier);
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === "require"))
    ) {
      const [specifier] = node.arguments;
      if (specifier && ts.isStringLiteralLike(specifier)) record(specifier);
      else found.push({ specifier: "(a computed module)", start: -1, end: -1 });
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}

/**
 * The listed unit an import points at ("lib/brand.ts" for "./brand" written
 * in lib/errors.ts, or for "@/lib/brand" written anywhere), or null when it
 * points at anything that is not on the list.
 */
function listedUnit(fromUnit, specifier) {
  let target = null;
  if (specifier.startsWith("@/")) target = specifier.slice(2);
  else if (specifier.startsWith(".")) target = posix.normalize(posix.join(posix.dirname(fromUnit), specifier));
  if (!target) return null;
  const candidate = `${target.replace(/\.(ts|mjs|js)$/, "")}.ts`;
  return UNITS.includes(candidate) ? candidate : null;
}

rmSync(BUILD, { recursive: true, force: true });

for (const unit of UNITS) {
  const source = readFileSync(join(ROOT, unit), "utf8");
  const { outputText } = ts.transpileModule(source, {
    fileName: unit,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      // Drop imports that are only used as types, whether or not they are
      // written `import type`.
      verbatimModuleSyntax: false,
      isolatedModules: true,
    },
  });
  // Imports of other listed units are pointed at their transpiled copies;
  // anything else stops the run. Rewritten last-to-first so the positions
  // of the earlier ones stay true.
  let code = outputText;
  for (const found of runtimeImports(unit, outputText).sort((a, b) => b.start - a.start)) {
    const dependency = listedUnit(unit, found.specifier);
    if (!dependency) {
      console.error(
        `${unit} imports "${found.specifier}" at runtime, which is not a listed unit, so it cannot be unit-tested.\n` +
          "Move the logic under test into a module whose only runtime imports are other listed units, add the\n" +
          "imported module to the UNITS list in scripts/run-unit-tests.mjs, or take this one off it.",
      );
      process.exit(1);
    }
    let relativePath = posix.relative(posix.dirname(unit), dependency.replace(/\.ts$/, ".mjs"));
    if (!relativePath.startsWith(".")) relativePath = `./${relativePath}`;
    code = code.slice(0, found.start) + relativePath + code.slice(found.end);
  }
  const target = join(BUILD, unit.replace(/\.ts$/, ".mjs"));
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, code);
}

// Relative to the folder the runner is started in, with forward slashes: on
// Node 21+ the arguments to --test are glob patterns, and an absolute
// Windows path (backslashes, a drive colon) is not a safe one.
const files = readdirSync(TESTS)
  .filter((name) => name.endsWith(".test.mjs"))
  .sort()
  .map((name) => relative(ROOT, join(TESTS, name)).split("\\").join("/"));

if (files.length === 0) {
  console.error(`No tests found in ${TESTS}.`);
  process.exit(1);
}

// Two reporters: the usual readable one on screen, and one that records
// every result with its file (scripts/unit-test-reporter.mjs). Node's exit
// code alone is not enough: on Node 22 a group that throws while it is set
// up drops its tests and the run still exits 0 (A-032). So the results are
// checked here as well, and either one failing fails the run.
const RESULTS = join(BUILD, "unit-test-results.jsonl");
const reporter = pathToFileURL(join(ROOT, "scripts", "unit-test-reporter.mjs")).href;
const result = spawnSync(
  process.execPath,
  [
    "--test",
    "--test-reporter=spec",
    "--test-reporter-destination=stdout",
    `--test-reporter=${reporter}`,
    `--test-reporter-destination=${RESULTS}`,
    ...files,
  ],
  { stdio: "inherit", cwd: ROOT },
);

let results = [];
try {
  results = readFileSync(RESULTS, "utf8")
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line));
} catch {
  // No results file: every test file is then reported below as giving no test.
}
const key = (path) => {
  const absolute = resolve(ROOT, path);
  return process.platform === "win32" ? absolute.toLowerCase() : absolute;
};
const problems = findProblems({ results, files, key });
if (problems.length > 0) {
  console.error(`\nThe unit tests did not all run and pass (${problems.length} problem${problems.length === 1 ? "" : "s"}):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
process.exit(result.status ?? 1);
