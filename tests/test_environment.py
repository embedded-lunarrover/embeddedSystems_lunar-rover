"""Stage 00 infrastructure smoke tests.

These tests validate only the development environment and repository layout.
They contain no lunar rover behavior.
"""

import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_python_version_supported():
    assert sys.version_info >= (3, 10)


def test_running_inside_project_venv():
    assert Path(sys.prefix).resolve() == (ROOT / ".venv").resolve()


def test_project_directories_exist():
    for name in (
        "reference", "docs", "models", "models/uppaal", "models/itemis",
        "verification", "generator", "generated", "simulation", "tests", "results",
    ):
        assert (ROOT / name).is_dir(), name


def test_reference_documents_present():
    for name in ("assignment.pdf", "reference.pdf"):
        pdf = ROOT / "reference" / name
        assert pdf.is_file(), name
        assert pdf.read_bytes()[:5] == b"%PDF-", name


def test_smoke_model_is_wellformed_uppaal_xml():
    root = ET.parse(ROOT / "verification" / "smoke" / "smoke.xml").getroot()
    assert root.tag == "nta"
    assert root.find("template") is not None
    assert root.find("system") is not None
