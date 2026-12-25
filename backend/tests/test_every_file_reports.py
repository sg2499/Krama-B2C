"""The check on the tests themselves: a silent file fails the run (T2)."""

import os
import shutil
import subprocess
import sys

import pytest

GOOD = "def test_one():\n    assert True\n"


def outcome(folder, **files):
    (folder / "tests").mkdir()
    (folder / "tests" / "__init__.py").touch()
    shutil.copy("tests/every_file_reports.py", folder / "tests")
    (folder / "tests" / "conftest.py").write_text('pytest_plugins = ["tests.every_file_reports"]\n')
    for name, body in files.items():
        (folder / "tests" / f"{name}.py").write_text(body)
    env = {k: v for k, v in os.environ.items() if not k.startswith("PYTEST")}
    asked = [sys.executable, "-m", "pytest", "tests", "-q", "-p", "no:cacheprovider", "--rootdir", str(folder)]
    return subprocess.run(asked, cwd=folder, env=env, capture_output=True, text=True, check=False)


def test_a_full_run_is_fine(tmp_path):
    assert outcome(tmp_path, test_a=GOOD, test_b=GOOD).returncode == 0


@pytest.mark.parametrize(
    "silent",
    [
        "",
        "def helper():\n    pass\n",
        "import pytest\npytest.skip('later', allow_module_level=True)\n",
        "import pytest\n\n@pytest.mark.skip\ndef test_two():\n    pass\n",
        GOOD + "\nimport pytest\n\n@pytest.mark.skip\ndef test_two():\n    pass\n",
        "import pytest\n\n@pytest.mark.parametrize('x', [])\ndef test_two(x):\n    pass\n",
    ],
)
def test_a_silent_file_fails_the_run(tmp_path, silent):
    said = outcome(tmp_path, test_a=GOOD, test_b=silent)
    assert said.returncode == 1, said.stdout
    assert "tests/test_b.py" in said.stdout
