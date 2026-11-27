"""Re-make the pictures in img/ from the site's own 3D models.

Needs Python with Playwright and a Chrome or Chromium browser.
Run from anywhere:  python3 tools/render-images.py
Set CHROME=/path/to/chrome to use a particular browser.
"""
import base64
import os
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "img"
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]

MENU = ["espresso", "cappuccino", "flat-white", "gur-latte", "kashmiri-chai",
        "iced-latte", "cold-brew", "croissant", "cinnamon-bun", "cheesecake"]
ROOMS = [("window", False), ("reading", False), ("counter", False), ("counter", True), ("window", True)]

SHOTS = (
    [{"name": f"menu-{i}", "kind": "dish", "id": i, "w": 600, "h": 600} for i in MENU]
    + [{"name": f"cup-{n}", "kind": "cup", "p": p, "zoom": z, "w": 800, "h": 800} for n, p, z in (("side", 1, 1.14), ("top", 2, 1.17), ("beans", 3, 1.0))]
    + [{"name": f"room-{s}-{'evening' if e else 'day'}", "kind": "room", "spot": s, "evening": e, "w": 900, "h": 1100} for s, e in ROOMS]
    + [{"name": "room-all-evening", "kind": "room", "spot": "all", "evening": True, "zoom": 1.36, "w": 1400, "h": 1000},
       {"name": "pottery", "kind": "pottery", "w": 1000, "h": 900},
       {"name": "bean-light", "kind": "bean", "colors": ["#B57C3D", "#E2C083", 0.55], "w": 240, "h": 240},
       {"name": "bean-medium", "kind": "bean", "colors": ["#6B3718", "#8E582C", 0.4], "w": 240, "h": 240},
       {"name": "bean-dark", "kind": "bean", "colors": ["#3A1B0C", "#241006", 0.2], "w": 240, "h": 240}]
)

RENDER = """(shot) => {
  const SJ = window.SJ, Mo = SJ.models;
  if (!window.__gl) {
    window.__gl = document.createElement('canvas');
    window.__gl.width = window.__gl.height = 64;
    window.__renderer = new SJ.Renderer(window.__gl, { shadowSize: 2048 });
  }
  const canvas = window.__gl, W = shot.w, H = shot.h;
  const over = W > 1000 ? 1.5 : 2;
  canvas.width = Math.round(W * over);
  canvas.height = Math.round(H * over);
  let sc, cam, time = 5;
  const settle = (frames, update) => {
    for (let i = 0; i < frames; i++) { update(i); sc.camera.update(0.05, 20); }
  };
  if (shot.kind === 'dish') {
    sc = SJ.scenes.menu();
    sc.select(shot.id, true);
    sc.aspect = W / H;
    settle(80, (i) => sc.update(0.05, 3 + i * 0.05, true));
    cam = sc.camera;
  } else if (shot.kind === 'cup') {
    sc = SJ.scenes.home();
    sc.enter();
    sc.setProgress(shot.p);
    sc.aspect = W / H;
    settle(160, (i) => sc.update(0.05, 3 + i * 0.05, true));
    cam = sc.camera;
    cam.radius *= shot.zoom || 1;
    cam.width *= shot.zoom || 1;
  } else if (shot.kind === 'room') {
    sc = SJ.scenes.gallery();
    sc.setSpot(shot.spot, true);
    sc.setEvening(shot.evening);
    sc.aspect = W / H;
    settle(140, () => sc.update(0.05, 0, false));
    cam = sc.camera;
    cam.radius *= shot.zoom || 1;
    cam.width *= shot.zoom || 1;
  } else {
    sc = SJ.scenes.menu();
    sc.puffs = [];
    sc.catcher = null;
    cam = new SJ.Camera();
    if (shot.kind === 'pottery') {
      const table = Mo.table(1.02, 0.96);
      const pot = Mo.teapot();
      pot.setScale(0.27); pot.pos = [0.06, 0.962, -0.04]; pot.rot = [0, 0.55, 0];
      const flowers = Mo.vase();
      flowers.pos = [-0.34, 0.962, -0.22];
      const a = Mo.smallCup(0.17); a.pos = [0.44, 0.962, 0.3]; a.rot = [0, 2.3, 0];
      const b = Mo.smallCup(0.17); b.pos = [-0.34, 0.962, 0.34]; b.rot = [0, -0.5, 0];
      sc.root.children = [table, pot, flowers, a, b];
      sc.shadow = { center: [0, 1, 0], radius: 1.8 };
      cam.set({ target: [0, 1.08, 0], yaw: 0.22, pitch: 0.5, radius: 0.74, width: 0.96 }, true);
    } else {
      const [color, color2, rough] = shot.colors;
      const skin = SJ.mat({ color, color2, rough, pattern: 6 });
      sc.root.children = [Mo.bean(skin, { pos: [0, 0, 0], rot: [0.55, -Math.PI / 2 + 0.3, -Math.PI / 2], scale: 0.9 })];
      sc.shadow = { center: [0, 0, 0], radius: 1.4 };
      cam.set({ target: [0, 0, 0], yaw: 0, pitch: 0.06, radius: 1.02, width: 1.02 }, true);
    }
  }
  cam.build(W / H);
  window.__renderer.render(sc, cam, time);
  const flat = document.createElement('canvas');
  flat.width = W; flat.height = H;
  const ctx = flat.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, W, H);
  return flat.toDataURL('image/webp', 0.84);
}"""

SHARE = """async (cup) => {
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 630;
  const x = c.getContext('2d');
  x.fillStyle = '#163a72';
  x.fillRect(0, 0, 1200, 630);
  x.strokeStyle = 'rgba(255,255,255,0.09)';
  x.lineWidth = 1.6;
  for (let gx = 0; gx < 1200; gx += 120) {
    for (let gy = 0; gy < 630; gy += 120) {
      x.strokeRect(gx + 30, gy + 30, 60, 60);
      x.beginPath(); x.moveTo(gx + 60, gy + 17); x.lineTo(gx + 103, gy + 60); x.lineTo(gx + 60, gy + 103); x.lineTo(gx + 17, gy + 60); x.closePath(); x.stroke();
      x.beginPath(); x.arc(gx + 60, gy + 60, 13, 0, Math.PI * 2); x.stroke();
    }
  }
  const img = new Image();
  img.src = cup;
  await img.decode();
  x.drawImage(img, 560, -10, 650, 650);
  x.fillStyle = '#fbf8f1';
  x.font = '600 112px Lora, Georgia, serif';
  x.fillText('Saanjh', 72, 276);
  x.font = '600 44px Lora, Georgia, serif';
  x.fillText('Coffee, shared slowly.', 76, 350);
  x.fillStyle = '#e5d2b0';
  x.font = '400 28px "DM Sans", system-ui, sans-serif';
  x.fillText('A concept 3D website', 76, 428);
  return c.toDataURL('image/jpeg', 0.88);
}"""


def save(data_url, path):
    path.write_bytes(base64.b64decode(data_url.split(",", 1)[1]))
    return path.stat().st_size


def main():
    OUT.mkdir(exist_ok=True)
    only = set(sys.argv[1:])
    total = 0
    with sync_playwright() as p:
        chrome = os.environ.get("CHROME")
        browser = p.chromium.launch(args=ARGS, **({"executable_path": chrome} if chrome else {}))
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        page.add_init_script("window.requestAnimationFrame = () => 0;")
        page.goto((ROOT / "index.html").as_uri())
        page.wait_for_function("window.SJ && window.SJ.scenes")
        for shot in SHOTS:
            if only and shot["name"] not in only:
                continue
            size = save(page.evaluate(RENDER, shot), OUT / f"{shot['name']}.webp")
            total += size
            print(f"{shot['name']}.webp  {size // 1024} KB", flush=True)
        if not only or "share" in only:
            cup = page.evaluate(RENDER, {"kind": "cup", "p": 0, "w": 800, "h": 800})
            size = save(page.evaluate(SHARE, cup), OUT / "share.jpg")
            total += size
            print(f"share.jpg  {size // 1024} KB")
        browser.close()
    if errors:
        sys.exit("errors: " + "; ".join(errors[:5]))
    print(f"done, {total // 1024} KB")


if __name__ == "__main__":
    main()
