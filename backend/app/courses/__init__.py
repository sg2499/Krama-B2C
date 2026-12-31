"""Courses: what is in Krama Home to learn, and how it gets here.

Questions are written and approved in the school version. A script there writes one
file, and an Owner loads it here from the Courses page. A person reads a chapter and
signs it off, and an Owner opens it.

    file.py      reads the file, and refuses one it doesn't know
    wording.py   what a wording tells: its label, its kind, what is wrong with it
    steps.py     which step each question may be used in, and when a skill has enough
    report.py    what a file would change here, without changing anything
    load.py      changes it, all of it or none of it
    sets.py      a chapter's questions as loaded, as signed off, and the difference
    sign_off.py  reading, signing off, opening, closing, taking back, bringing back
    given.py     the one place that decides what a child may be given
"""
