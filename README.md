# Krama Home

Maths practice at home, for families. A product of Zetta Metrics.

**This is a separate product from the school version of Krama.** It has its own
code, address, servers, database and sign-ins. Never copy a database address,
key or password from one to the other, and never import code across. One thing is
the same in both on purpose, how an answer is marked, and a script copies it (below).

## What is here now: H1, the outline, and the first of the server

The pages still run on sample data in the browser. The server in `backend` is
being built beside them, one part at a time, and the pages move to it from H3 on.

The child's screens, working on sample data: the first meeting with the Buddy,
Today, the seven steps of a skill, the Buddy, the weekly plan, progress, the
Recovery Session, the Proof Page, the Sunday Page and the account.

Also the pages a parent reads first: Home, How It Works, Try One Skill, What You
Get, Our Money Promise, Safety and Your Child's Data, Help, and the legal drafts.
They sit in `app/(public)`, load none of the child's app and write nothing to the
browser. Joining, Sign In and Forgotten Password are there too. They come filled
in with an invented family, send nothing and keep nothing that is typed. One
answer is kept: the parent's yes or no to the Buddy, for the child's screens.

**Krama Control** is Krama's own side, at `/control`: Today, Worrying Messages, To
Review, Families, Learning, Settings and Change History, on invented families. This one is the
outline: it has no lock, and opens only on the private test link. It reads the child's record in this browser and
never writes it, keeps its own, and loads nothing of the child's store. No other page
links to it. A setting is tried on test families, then used for everyone, and can be
put back one step at a time. The child's screens follow only one of them so far: the
Buddy's switch.

**The real Krama Control** is at `/desk`, on its own address,
`control.home.zetta-metrics.com`, with the server behind every page: signing in,
People at Krama, Change History, Pages That Broke, and your own sign-in. The
outline's pages move there one part at a time. Which address opens which pages is
in `frontend/addresses.mjs`, and every other address answers 404.

**The families' real pages** are in `frontend/app/home`, and open on
`home.zetta-metrics.com`: Sign In, the first questions, Today, the account and Talk to
Someone. Each has the server behind it, and keeps nothing in the browser but the
sign-in. Everything a family sees beyond those five is still the outline:

- **The outline's pages use no server, no accounts and no AI.** Everything is kept in
  the browser that opens it. The Buddy's replies are written in advance and chosen by rules.
- **The Buddy is on every screen,** checks included. While a check is open it
  answers a worry and never a sum. `BUDDY_BESIDE_CHECKS` in
  `frontend/lib/buddy.ts` takes it off the check screens.
- **A parent can say no to the Buddy,** when joining or later in the account.
  Then there is no AI, no character and no box to write a message in. Every
  screen asks `withBuddy` in the store. An answer that can't be read is a no.
- **Krama can turn the Buddy off for everyone,** at once. The switch is in Krama's
  own record, read through `lib/forEveryone.ts`, and no parent's answer is changed.
  Only a plain "on" lets the Buddy in, so a record that can't be read means off.
- **Talk to Someone** gives 1098, 112 and a grown-up, with nothing to type. It
  takes the Buddy's place on every screen, and is in every child's account.
- **The word list in `listening.ts` is not a safety system.** The real one, with
  a person at Krama behind it, comes with H5.
- **All questions and replies are drafts.** Nothing here may be shown to a real
  child before the academic sign-off.
- Search engines are told not to list it (`next.config.mjs`, `app/layout.tsx`).

## The server: `backend`

FastAPI and Postgres 17, on Render in Singapore. `render.yaml` describes both, and
Render reads it from `main`.

- **It starts only with real settings.** A missing or simple secret, a database that
  isn't Postgres, or an address that isn't exact stops it, with a sentence that
  names the setting and never its value (`app/config.py`).
- **Only our own two addresses may call it,** and only with our own header
  (`app/front_door.py`). The health check is the one exception.
- **Every error has a sentence** for a family and one for Krama, in one table
  (`app/errors.py`). A route can't refuse with a code that isn't there.
- **Every limit is in one table** (`app/limits.py`), counted for a network that a
  caller can't make up (`app/network.py`).
- **A database error's row never reaches the log** (`app/log_safety.py`).
- **A page that breaks can be reported** (`app/faults.py`): which page, which build,
  which kind. No name, answer, message or address. **On for Krama Control's
  address and the families' own,** in `REPORTS_FROM` in `frontend/lib/faults.ts`. The
  outline promises that nothing leaves the browser, so it never sends one. It is
  never sent from Talk to Someone.
- **Every route says who may call it** (`app/who_may_call.py`), or the server doesn't
  start.
- **Signing in to Krama Control** takes a password and then a code
  (`app/staff_sign_in.py`). Every try is counted before it is looked at
  (`app/tries.py`). There are three roles, read again on every call (`app/staff.py`).
  A sign-in lasts 30 minutes without use, or a working day while the database is
  marked as holding made-up families only.
- **A child signs in with a name and a password** (`app/children.py`,
  `app/child_routes.py`). Who the child is comes from that sign-in and from nothing
  else. The page also says which child it was opened for, and if the two differ
  nothing is read or done. No child is kept without a parent's yes: the database
  itself refuses one.
- **A parent opens an account in five steps** (`app/joining`): their name and email, a
  code to that email, what they agree to, the child, the child's sign-in. What is typed
  waits on the server, sealed, and is wiped after a day or the moment the account
  opens. The last step writes everything together or nothing. **Joining is closed**
  until an Owner opens it in Krama Control, for everyone or by invitation, and it can't be
  opened while a setting is missing. Only made-up families can join: the database itself
  refuses a real parent until there is a way to check that they are an adult.
- **The words a parent agrees to** are files in `app/joining/wording`. **One that has gone
  live is never changed.** New words are a new file, and its print goes into
  `tests/test_joining.py`.
- **Email goes out from one worker** (`app/outbox.py`, `app/mail.py`), a thread beside the
  server. A message that was cut off in the middle is Not Known, and never sent again by
  itself. In the trial it writes only to the addresses in `EMAIL_ONLY_TO`, on Render.
- **The server works as a weaker user of the database** (`krama_home_app`), with only
  the rights each migration gives it. A new table needs its own `grant`. It can add a
  line to Change History and can't change or remove one.
- **An answer is marked by the school version's own rules** (`app/marking`), and
  `app/marking/__init__.py` is the only way in. No AI marks anything. The files
  inside are copies: **never change them here.** One changed letter fails a test. When
  the school version's marking changes, copy it again and make the shared answers again:

  ```
  python scripts/copy_marker.py copy <a clone of the school version> <commit>
  python scripts/shared_answers.py <that clone> <the bank's wordings, never in Git>
  ```

  GitHub compares the two on every ship and warns when they differ. It never stops a ship.
- **Questions are loaded from one file** (`app/courses`), on the Courses page of Krama
  Control: a report, a dry run, then the load, all of it or none of it. The file is
  written by the school version's `export_for_home.py`. **It never goes into this
  repository, and neither does a question of it:** the tests use a made-up course
  (`tests/a_course.py`). A wording is kept as a version that nothing here can change.
  Loading shows nothing to a child.
- **The tables change only by migrations** (`backend/alembic`), which Render runs
  before the new version starts.

**The test database is a free one, and Render ends it after 30 days.** Once the new
one is there, this makes it ready, in the service's Shell on Render:

```
python scripts/make_ready.py
```

It refuses a database that holds real families, or one that doesn't say what it holds.
Joining is closed in a new database, so open it again in Krama Control if it was open.
Then add the people who work here, in the same Shell, and load the questions again from
the Courses page:

```
python scripts/staff.py add
```

It prints a start code, which works once, for 24 hours. The person uses it at Krama
Control's address to choose their own password and set up their phone. The same
script lists everyone, makes a new start code for a lost phone or password
(`code nila`), changes roles (`roles nila`) and switches a person off (`off nila`).
None of this can be done from a page, on purpose. **A start code is never sent in a chat.**

A made-up family to try Krama Home with, in the same Shell:

```
python scripts/families.py add
```

It shows each child's sign-in name and password once. Run it again for another family,
`list` to see them, and `password anaya.r` for a new password. It refuses a database
that isn't marked as made up.

To run the server's tests on your own computer you need a local Postgres with an
empty database whose name ends in `_test`. The tests empty it.

```
cd backend
pip install -r requirements-dev.txt
$env:TEST_DATABASE_URL = "postgresql+psycopg://postgres:postgres@localhost:5432/krama_home_test"
python -m pytest tests -q
```

You don't have to: GitHub runs them on every ship.

## Its own environment

Krama Home shares no environment with the school version.

- **Python:** `.venv`, inside this folder. The server's packages go here
  and nowhere else. The prompt shows `(krama-home)` when it is on.
- **Node packages:** `frontend/node_modules`, inside this folder.

Never activate the school's `school_enrichment` environment here. Make this one
once, from this folder, in PowerShell:

```
python -m venv .venv --prompt krama-home
.\.venv\Scripts\Activate.ps1
```

## Run it

Needs Node 24.

```
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. **Sample Controls**, at the top of every page, skips
ahead seven days, so the second check can be walked in one sitting.

**The real Krama Control on this computer** needs the server running (copy
`backend/.env.example` to `backend/.env`, with `CONTROL_ORIGIN=http://localhost:3001`)
and a second window:

```
$env:KRAMA_CONTROL_HOST = "localhost"
npm run dev -- -p 3001
```

The families' real pages the same way, with `KRAMA_HOME_HOST` in place of
`KRAMA_CONTROL_HOST` and `FAMILIES_ORIGIN` in place of `CONTROL_ORIGIN`.

## How a change goes live

There is one way, for every change, from this folder:

```
.\scripts\ship.ps1 -Branch "a-short-name" -Message "What changed" -AutoMerge
```

On GitHub this folder is the repository `sg2499/Krama-B2C`. **It is public: anyone can
read every file and every old version. Nothing private goes in it, ever.**

It puts the change on a branch, looks for key files and secrets, pushes, opens a
pull request, waits for the checks, and merges only if they pass on that exact
commit. Vercel, connected to that repository on 23 Dec 2026, then builds `main`
and the site changes at https://krama-home.vercel.app. If it stops, it says
"Nothing was merged" and why. Fix that and run the same command again.

- **Nothing goes straight to `main`.** GitHub's own rule for that is not switched
  on yet. Until it is, the script is the gate, and `.githooks/pre-push`
  (switched on by the first ship) stops an accident. Neither is a lock.
- **The checks** are in `.github/workflows/ci.yml`: secrets, stray spaces, known
  weaknesses in the packages, the server's lint and tests on Postgres, then the
  website's types, lint, unit tests and build.
- **`vercel deploy` from the PC is only the fallback,** for when Vercel does not
  pick up a merge. It puts up whatever is in the folder, in GitHub or not.
- **Git starts in this folder, never in the one above it.** That one holds key
  files. The script checks this every time.

## Where things are

| Folder | What |
|---|---|
| `backend/app` | The server. Each file says at the top what it is for |
| `frontend/addresses.mjs` | Which address opens which pages |
| `frontend/lib/desk`, `frontend/components/desk` | The real Krama Control. It loads nothing of the outline's |
| `frontend/lib/home`, `frontend/components/home` | The families' real pages. They load nothing of the outline's |
| `frontend/lib/path.ts` | The rules of the path: order, the two checks, the 7-day wait, when help is closed |
| `frontend/lib/public.ts` | What the public pages may show from the course. Only the server reads it |
| `frontend/tests/unit/never-again.test.mjs` | The school version's faults, held shut by a script |
| `frontend/lib/week.ts` | The weekly plan and the Sunday Page, worked out by rule |
| `frontend/lib/store.tsx` | What the outline remembers. Server calls replace this from H3 |
| `frontend/lib/sample/` | Sample family, course and questions. All of it goes in H8 |
| `frontend/lib/sampleMarking.ts` | Marks the sample questions only. The real marking rules come in H2 |
| `frontend/lib/today.ts` | The one job on Today, by the same rules as the plan |
| `frontend/lib/todayView.ts` | How Today looks for each kind of day: the heading, the word on the lit step, the week |
| `frontend/lib/climb.ts` | The seven steps as a picture: which one the light is on, never one still to come |
| `frontend/app/look.css` | The layout of every page of a child or a parent: 12 columns, one left edge, one set of sizes |
| `frontend/app/control.css` | The same look, plainer and closer together, for Krama Control. No family's page loads it |
| `frontend/lib/control/oneOpen.ts` | Which message, reply or question is open. Only a person changes it |
| `frontend/assets/look` | The pictures of the climb and the Buddy, drawn by Krama. Nothing 3D runs on a child's device |
| `frontend/lib/lines.ts` | What the Buddy says first, moment by moment, in both languages, never the same twice running |
| `frontend/lib/plain.ts` | What the page says instead when there is no Buddy, and the words of Talk to Someone |
| `frontend/lib/home.ts` | How the kept record begins, is read back, and changes with a parent's yes or no |
| `frontend/lib/listening.ts` | What a child's message is about. Danger is looked for first, Maths last |
| `frontend/lib/buddy.ts` | The Buddy's replies, and the lock that closes Maths during a check. The real Buddy comes in H5 behind the same function |
| `frontend/lib/memory.ts` | What the Buddy knows, worked out from the child's own answers |
