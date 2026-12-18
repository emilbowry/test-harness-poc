"""Render the platform requirement tree with the same parser used by the compiler."""
import argparse
import os
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "framework"))
from engine.requirements import SENTENCE, check, parse_file, read


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--update", action="store_true", help="regenerate INDEX.md")
    parser.add_argument("--output", type=Path, help="scratch directory for requirements.json")
    args = parser.parse_args()
    if args.output is None:
        if not os.getenv("PROJECT_LOCAL_HOME"):
            parser.error("use nix develop or specify --output")
        args.output = Path(os.environ["PROJECT_LOCAL_HOME"]) / "ears"
    try:
        result = check(Path(__file__).resolve().parents[1], args.output, args.update)
    except ValueError as error:
        parser.error(str(error))
    print(f"Checked {len(result)} requirements")
