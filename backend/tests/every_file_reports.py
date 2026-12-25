"""A test file that gives no passing test fails the run (T2, A-032).

pytest ends well when a file is skipped whole or holds no test at all, and then
nobody notices that a rule has stopped being checked. Asked for the whole folder,
this wants at least one pass from every file, and no skipped test anywhere.
"""

from pathlib import Path

passed: set[str] = set()
skipped: set[str] = set()


def pytest_runtest_logreport(report):
    where = report.nodeid.split("::")[0]
    if report.skipped:
        skipped.add(where)
    elif report.when == "call" and report.passed:
        passed.add(where)


def pytest_sessionfinish(session, exitstatus):
    config = session.config
    # Someone who asks for one test, or one file, gets just that.
    if (
        config.option.keyword
        or config.option.markexpr
        or config.option.collectonly
        or getattr(config.option, "lf", False)
    ):
        return
    silent = []
    for asked in config.args:
        folder = Path(asked.split("::")[0]).resolve()
        if folder.is_dir():
            for file in sorted(folder.rglob("test_*.py")):
                name = file.relative_to(config.rootpath).as_posix()
                if name not in passed:
                    silent.append(f"{name} gave no passing test")
    silent += [f"{name} skipped a test" for name in sorted(skipped)]
    if silent:
        print("\nNot every test file reported:\n  " + "\n  ".join(silent))
        session.exitstatus = session.exitstatus or 1
