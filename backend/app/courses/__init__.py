"""Courses: what is in Krama Home to learn, and how it gets here.

Questions are written and approved in the school version. A script there writes one
file, and an Owner loads it here from the Courses page. Nothing in this package
gives a question to a child.

    file.py      reads the file, and refuses one it doesn't know
    wording.py   what a wording tells: its label, its kind, what is wrong with it
    steps.py     which step each question may be used in, and when a skill has enough
    report.py    what a file would change here, without changing anything
    load.py      changes it, all of it or none of it
"""
