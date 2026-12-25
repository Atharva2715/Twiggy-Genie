"""Fetch the credited Pexels photos at a web-friendly size."""
from pathlib import Path
import json
import subprocess

root = Path(__file__).resolve().parent.parent
photos = root / "public/photos"
manifest = json.loads((photos / "credits.json").read_text(encoding="utf-8"))
for item in manifest:
    target = photos / (item["slug"] + ".jpg")
    if target.exists() and target.stat().st_size > 1000:
        continue
    photo_id = item["id"]
    url = f"https://images.pexels.com/photos/{photo_id}/pexels-photo-{photo_id}.jpeg?w=1200"
    result = subprocess.run(["curl.exe", "-L", "--fail", "--max-time", "30", "-sS", url, "-o", str(target)])
    print(item["slug"], "ready" if result.returncode == 0 else "unavailable", flush=True)
