"""Re-export the complete illustrated merge kitchen from its source sheets."""
from pathlib import Path
from runpy import run_path


if __name__ == "__main__":
    exporter = Path(__file__).resolve().parents[2]/"tools/export-kitchen-paper-art.py"
    run_path(str(exporter))["merge"]()
