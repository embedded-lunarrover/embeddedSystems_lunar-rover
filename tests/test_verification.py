"""Stage 03 consistency checks of the verification artifacts (no verifyta needed).

The verification results themselves come from `make verify`. These tests only
make sure that
- the faulty model variant is the approved model with exactly one error (the
  arbitration ignores the permission), so the counterexample stays meaningful
  when the approved model changes;
- docs/verification.md documents exactly the queries in verification/lunar_rover.q;
- the logs in results/ belong to the current model and query files and report the expected results,
  including the counterexamples of the faulty variant (so a stale log cannot go unnoticed).
"""

import hashlib
import re

from test_model import MODEL, ROOT

FAULTY = ROOT / "models" / "uppaal" / "lunar_rover_faulty.xml"
QUERIES = ROOT / "verification" / "lunar_rover.q"
VERIFICATION_DOC = ROOT / "docs" / "verification.md"

CORRECT_ARBITRATION = """    if (permitted) {
        return request;
    }
    return STOP;
}"""
FAULTY_ARBITRATION = """    // FEHLER: Die Freigabe (permitted) wird nicht geprueft.
    return request;
}"""
HEADER_RE = re.compile(r"<!--.*?-->", re.S)  # first XML comment: description of the file


def test_faulty_variant_differs_only_in_the_arbitration():
    correct, faulty = MODEL.read_text(), FAULTY.read_text()
    assert correct.count(CORRECT_ARBITRATION) == 1
    assert faulty.count(FAULTY_ARBITRATION) == 1
    repaired = faulty.replace(FAULTY_ARBITRATION, CORRECT_ARBITRATION)
    assert HEADER_RE.sub("", repaired, count=1) == HEADER_RE.sub("", correct, count=1)


def test_documentation_lists_exactly_the_queries():
    queries = re.findall(r"^/\*\s*([EP]\d+)\b", QUERIES.read_text(), re.M)
    documented = re.findall(r"^\| ([EP]\d+) \|", VERIFICATION_DOC.read_text(), re.M)
    assert len(queries) == len(set(queries))
    assert documented == queries


def _sha256(path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def test_verification_logs_belong_to_the_current_files():
    ids = re.findall(r"^/\*\s*([EP]\d+)\b", QUERIES.read_text(), re.M)
    for log, model, counterexamples in [("verification.log", MODEL, []),
                                        ("verification-faulty.log", FAULTY, ["E2", "E5"])]:
        text = (ROOT / "results" / log).read_text()
        assert text.startswith(f"# verifyta verification of {model.relative_to(ROOT)}: PASS"), log
        assert f"model sha256: {_sha256(model)}" in text, log
        assert f"queries sha256: {_sha256(QUERIES)}" in text, log
        rows = re.findall(r"^([EP]\d+): expected (.+), observed (.+)$", text, re.M)
        assert [r[0] for r in rows] == ids and all(e == o for _, e, o in rows), log
        assert [i for i, e, _ in rows if e == "NOT satisfied"] == counterexamples, log
        for i in counterexamples:
            assert f"shortest counterexample for {i}: generated" in text, log
    check = (ROOT / "results" / "model-check.log").read_text()
    assert check.startswith("# verifyta model syntax check: PASS")
    assert f"model sha256: {_sha256(MODEL)}" in check
