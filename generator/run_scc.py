"""Headless code generation with the official itemis CREATE statechart compiler (scc).

    python generator/run_scc.py              # = make generate: models/itemis/*.ysc + lunar_rover.sgen -> generated/
    python generator/run_scc.py --out DIR    # same generation, written to DIR (regeneration check)

The generator itself is the official itemis CREATE Python generator (`create::python`), configured by
models/itemis/lunar_rover.sgen. In the GUI the same .sgen is run with "Generate Code Artifacts"; it writes through
the linked folder `generated` of the Eclipse project (models/itemis/.project) directly into <repository>/generated.

This wrapper exists for two reasons:
1. The `scc` script shipped with itemis CREATE 5.6.3 for macOS crashes ("Segmentation fault: 11"): its
   `headless.ini` references an Equinox launcher and an x86_64 JRE that the arm64 bundle does not contain.
   The wrapper writes an equivalent ini that points to the launcher and JRE actually present and starts the
   same official application (`com.yakindu.sct.generator.application`). The app bundle is not modified.
2. Headless, the compiler uses its base directory as an Eclipse workspace (it creates `.metadata/`) and
   writes to <baseDir>/<targetProject>/<targetFolder>. The wrapper uses a temporary base directory, loads
   the models in place by absolute path, and copies the generated files to the output folder. Nothing else
   is written into the repository.

Location of the app: $ITEMIS_CREATE_APP, else the standard macOS install location.
"""

from __future__ import annotations

import argparse
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODELS = ROOT / "models" / "itemis"
SGEN = MODELS / "lunar_rover.sgen"
DEFAULT_OUT = ROOT / "generated"
DEFAULT_APP = "/Applications/itemis CREATE.app"


def itemis_app() -> Path:
    return Path(os.environ.get("ITEMIS_CREATE_APP", DEFAULT_APP))


def _one(pattern: str, base: Path) -> Path:
    hits = sorted(base.glob(pattern))
    if len(hits) != 1:
        sys.exit(f"[run_scc] expected exactly one match for {pattern!r} in {base}, found {len(hits)}")
    return hits[0]


def build_ini(app: Path) -> str:
    plugins = app / "Contents" / "Eclipse" / "plugins"
    launcher_jar = _one("org.eclipse.equinox.launcher_*.jar", plugins)
    launcher_lib = _one("org.eclipse.equinox.launcher.cocoa.macosx.*", plugins)
    jre = _one("org.eclipse.justj.openjdk.hotspot.jre.full.stripped.macosx.*/jre/lib/libjli.dylib", plugins)
    lines = [
        "-startup", str(launcher_jar),
        "--launcher.library", str(launcher_lib),
        "-noSplash",
        "-application", "com.yakindu.sct.generator.application",
        "-data", "@noDefault",  # the application itself uses baseDir as Eclipse workspace
        "-eclipse.product", "org.eclipse.platform.ide",
        "--launcher.suppressErrors",
        "-vm", str(jre),
        "-vmargs",
        "-Dorg.eclipse.emf.ecore.plugin.EcorePlugin.doNotLoadResourcesPlugin=true",
        "-Dosgi.requiredJavaVersion=17",
        "-Djava.awt.headless=true",
        "-Xms256m", "-Xmx3G", "-XX:+UseParallelGC",
        "--enable-native-access=ALL-UNNAMED",
        "--sun-misc-unsafe-memory-access=allow",
    ]
    return "\n".join(lines) + "\n"


def outlet(sgen_text: str) -> tuple[str, str]:
    """(targetProject, targetFolder), identical for all statecharts of the .sgen."""
    projects = set(re.findall(r'targetProject\s*=\s*"([^"]+)"', sgen_text))
    folders = set(re.findall(r'targetFolder\s*=\s*"([^"]+)"', sgen_text))
    if len(projects) != 1 or len(folders) != 1:
        sys.exit(f"[run_scc] {SGEN.name}: expected one targetProject/targetFolder, got {projects}/{folders}")
    return projects.pop(), folders.pop()


def generate(out_dir: Path, models_dir: Path = MODELS) -> list[Path]:
    app = itemis_app()
    exe = app / "Contents" / "MacOS" / "itemisCREATE"
    if not exe.is_file():
        sys.exit(f"[run_scc] itemis CREATE executable not found: {exe} (set ITEMIS_CREATE_APP)")
    statecharts = sorted(models_dir.glob("*.ysc"))
    sgen = models_dir / "lunar_rover.sgen"
    project, folder = outlet(sgen.read_text(encoding="utf-8"))
    with tempfile.TemporaryDirectory(prefix="scc-") as tmp:
        ini = Path(tmp) / "headless.ini"
        ini.write_text(build_ini(app), encoding="utf-8")
        base = Path(tmp) / "base"
        base.mkdir()
        models = ",".join(str(p) for p in [*statecharts, sgen])
        rc = subprocess.call([str(exe), "--launcher.ini", str(ini), "-d", str(base), "-m", models])
        produced = sorted((base / project / folder).glob("*.py"))
        if rc != 0 or not produced:
            sys.exit(f"[run_scc] generation failed (exit code {rc}, {len(produced)} files produced)")
        out_dir.mkdir(parents=True, exist_ok=True)
        written = []
        for src in produced:
            shutil.copyfile(src, out_dir / src.name)
            written.append(out_dir / src.name)
    return written


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="output folder (default: generated/)")
    parser.add_argument("--models", type=Path, default=MODELS, help="itemis models folder (default: models/itemis/)")
    args = parser.parse_args(argv)
    for path in generate(args.out.resolve(), models_dir=args.models.resolve()):
        print(f"[run_scc] wrote {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
