"""Rebuild the illustrated jigsaw subjects, mechanisms and full-screen repair bench."""
from pathlib import Path
from runpy import run_path
from PIL import Image

root = Path(__file__).resolve().parent
for topic in ['collection','mechanisms']:
    run_path(str(root/topic/'export.py'))
project = root.parents[1]
shop = Image.open(project/'art/illustrated-ui/source/jigsaw-workshop.png').convert('RGB')
shop.thumbnail((1100,1800), Image.Resampling.LANCZOS)
shop.save(project/'assets/resources/art/latest/jigsaw/background.jpg', quality=91, subsampling=0, optimize=True)
