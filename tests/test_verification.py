"""Stage 03 consistency checks of the verification artifacts (no verifyta needed).

The verification results themselves come from `make verify`. These tests only
make sure that
- each faulty model variant is the approved model with exactly one error (the
  arbitration ignores the permission; the MC returns one second too late), so the
  counterexamples stay meaningful when the approved model changes;
- verification/verify_model.py expects exactly the violations documented here;
- docs/verification.md documents exactly the queries in verification/lunar_rover.q;
- the logs in results/ belong to the current model and query files and report the expected results,
  including the counterexamples (so a stale log cannot go unnoticed).
"""

import hashlib
import re
import sys

import pytest

from test_model import MODEL, ROOT

sys.path.insert(0, str(ROOT / "verification"))
import verify_model  # noqa: E402

QUERIES = ROOT / "verification" / "lunar_rover.q"
VERIFICATION_DOC = ROOT / "docs" / "03_verifikation.md"
ID_RE = re.compile(r"^/\*\s*([EPN]\d+)\b", re.M)
HEADER_RE = re.compile(r"<!--.*?-->", re.S)  # first XML comment: description of the file

# variant: (correct text, faulty text, queries violated besides N1, recorded counterexamples)
FAULTS = {
    "lunar_rover_faulty.xml": (
        """    if (permitted) {
        return request;
    }
    return STOP;
}""",
        """    // FEHLER: Die Freigabe (permitted) wird nicht geprueft.
    return request;
}""",
        ["E2", "E6", "P5"],
        ["E2", "E6"],
    ),
    "lunar_rover_faulty_return.xml": (
        """battery &lt;= distance + BATTERY_RESERVE + 1
or distance &gt;= AREA_LIMIT""",
        """battery &lt;= distance + BATTERY_RESERVE
or distance &gt; AREA_LIMIT""",
        ["E3", "E4", "E5", "P3"],
        ["E4", "E5"],
    ),
}
LOGS = {
    "verification.log": (MODEL, [], ["N1"]),
    **{f"verification-{name[len('lunar_rover_'):-4].replace('_', '-')}.log":
       (ROOT / "models" / "uppaal" / name, violated, traced)
       for name, (_, _, violated, traced) in FAULTS.items()},
}


def _ids() -> list[str]:
    return ID_RE.findall(QUERIES.read_text())


@pytest.mark.parametrize("name", list(FAULTS))
def test_faulty_variant_differs_in_exactly_one_error(name):
    correct_text, faulty_text, _, _ = FAULTS[name]
    correct = MODEL.read_text()
    faulty = (ROOT / "models" / "uppaal" / name).read_text()
    assert correct.count(correct_text) == 1
    assert faulty.count(faulty_text) == 1
    repaired = faulty.replace(faulty_text, correct_text)
    assert HEADER_RE.sub("", repaired, count=1) == HEADER_RE.sub("", correct, count=1)


def test_script_expects_the_documented_violations():
    script = {(model, log): (list(violated), list(traced))
              for model, log, violated, traced in verify_model.VARIANTS}
    for log, (model, violated, traced) in LOGS.items():
        assert script[(model, ROOT / "results" / log)] == (violated, traced), log


def test_documentation_lists_exactly_the_queries():
    queries = _ids()
    doc = VERIFICATION_DOC.read_text(encoding="utf-8")
    assert len(queries) == len(set(queries))
    table_e = re.findall(r"^\| \*\*(E\d+)\*\* \|", doc, re.M)
    assert table_e == [q for q in queries if q.startswith("E")]
    cited = set(re.findall(r"\b([EPN]\d+)\b", doc))
    assert cited == set(queries)


def _sha256(path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


@pytest.mark.parametrize("log", list(LOGS))
def test_verification_logs_belong_to_the_current_files(log):
    model, violated, traced = LOGS[log]
    ids = _ids()
    text = (ROOT / "results" / log).read_text()
    assert text.startswith(f"# verifyta verification of {model.relative_to(ROOT)}: PASS"), log
    assert f"model sha256: {_sha256(model)}" in text, log
    assert f"queries sha256: {_sha256(QUERIES)}" in text, log
    rows = re.findall(r"^([EPN]\d+): expected (.+), observed (.+)$", text, re.M)
    assert [r[0] for r in rows] == ids and all(e == o for _, e, o in rows), log
    not_satisfied = [i for i, e, _ in rows if e == "NOT satisfied"]
    assert not_satisfied == sorted(set(violated) | {i for i in ids if i.startswith("N")}, key=ids.index), log
    for i in traced:
        assert f"shortest counterexample for {i}: generated" in text, log


def test_model_check_log_belongs_to_the_current_model():
    check = (ROOT / "results" / "model-check.log").read_text()
    assert check.startswith("# verifyta model syntax check: PASS")
    assert f"model sha256: {_sha256(MODEL)}" in check
