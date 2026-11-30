"""
Automated 1080p YouTube-ready Devpost Demo Video Producer for VeilDesk v4 (#BuildHybridAI 2026).
Showcases:
  1. Calm 2-step Home Screen -> 1-click Freelance NDA progressive Split-Brain analysis
  2. Clause redlines & ready-to-send Reply Email with Real Names <-> Hidden Placeholders toggle
  3. What Cloud Saw (Wire Proof + coarse magnitude bands) + Privacy & AI Log (matching SHA-256 receipts)
  4. Real scanned contract image (.png) upload -> 100% local in-browser OCR + automatic secret shielding
  5. Manifest V3 Chrome Side Panel Extension built from the shared src/core/ SDK
  6. Editorial Paper & Ink closing summary card
"""
import asyncio
import http.server
import json
import os
import shutil
import socketserver
import subprocess
import sys
import threading
import time
from pathlib import Path

import edge_tts
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(r"d:\EarnMoney\03_hackathons\2026-12_buildhybridai-veildesk")
EXT_DIR = ROOT / "dist-extension"
VIDEO_DIR = ROOT / "submission" / "video"
SHOT_DIR = ROOT / "submission" / "screenshots"
WORK_DIR = Path(
    r"C:\Users\HP\.gemini\antigravity\brain\b50b0fca-c613-49e0-b7ee-221a4008c0ce\scratch\veildesk_video_v4"
)
CHROME_EXE = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
LIVE_URL = os.environ.get("VEILDESK_LIVE_URL", "https://lenhihaoseo.github.io/veildesk/")

VW, VH = 1440, 810
VOICE = "en-US-AndrewNeural"
RATE = "+5%"
GAP = 0.50

SCENES = [
    (
        "s1_home_launch",
        "Freelancers, clinicians, and finance teams need frontier AI to catch hidden legal or compliance traps, yet cannot upload raw NDAs, medical notes, or credentials to cloud servers. Meet VeilDesk—a zero-leak workspace powered by Firebase AI Logic Hybrid Inference. Drop any PDF, Word, Excel, or photo, or launch an example in one click.",
    ),
    (
        "s2_risks_email",
        "Within seconds, Stage One locks strictly on-device to mask fifteen private details locally, while Stage Two and Three audit only anonymized tokens for critical clauses like uncapped liability and background IP grabs. In Reply Email, toggle between Hidden Placeholders returned by cloud AI and Real Names restored locally in your browser.",
    ),
    (
        "s3_wire_egress",
        "Every cloud call passes through one centralized Egress Guard. Open What Cloud Saw alongside the Privacy and AI Log to verify zero raw secrets left your device—only placeholders, coarse financial magnitude bands, matching SHA-256 payload receipts, and live Firebase inferenceSource telemetry.",
    ),
    (
        "s4_photo_ocr",
        "Real contracts often arrive as PDFs or scanned photos. Upload a scanned contract image directly on the home screen: VeilDesk extracts text one hundred percent locally via on-device Gemini Nano Vision with automatic WebAssembly OCR fallback, masking SSNs, emails, and fees before a single byte touches the network.",
    ),
    (
        "s5_chrome_extension",
        "And because privacy belongs inside your daily workflow, VeilDesk also compiles its shared core SDK into a Manifest V3 Chrome Side Panel Extension. Open it right beside Gmail, Google Docs, or Upwork to scan selected text, hide secrets locally, and copy a safe reply without switching tabs.",
    ),
    (
        "s6_closing",
        "VeilDesk turns Firebase AI Logic Hybrid Inference into a provably private product—open source under Apache 2.0, backed by ten automated security tests, shipping as an offline PWA and Chrome Extension, live today at lenhihaoseo.github.io/veildesk.",
    ),
]

CURSOR_JS = """
(() => {
  if (document.getElementById('__demo_cursor')) return;
  const st = document.createElement('style');
  st.textContent = `
    #__demo_cursor {
      position: fixed; top: 0; left: 0; width: 20px; height: 20px;
      margin: -10px 0 0 -10px; border-radius: 50%;
      background: rgba(22, 101, 52, 0.25);
      border: 2.5px solid #166534;
      pointer-events: none; z-index: 2147483647;
      transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), background 0.15s;
      transform: translate3d(720px, 405px, 0);
      box-shadow: 0 2px 10px rgba(20, 20, 19, 0.18);
    }
    #__demo_cursor.clicking {
      background: rgba(20, 20, 19, 0.75);
      border-color: #141413;
      transform: var(--pos) scale(0.72) !important;
    }
  `;
  document.head.appendChild(st);
  const dot = document.createElement('div');
  dot.id = '__demo_cursor';
  document.body.appendChild(dot);
  window.__moveCursor = (x, y) => {
    dot.style.setProperty('--pos', `translate3d(${x}px, ${y}px, 0)`);
    dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };
  window.__pulseClick = () => {
    dot.classList.add('clicking');
    setTimeout(() => dot.classList.remove('clicking'), 240);
  };
})();
"""


def run_ffmpeg(args):
    subprocess.run(
        ["ffmpeg", "-y", *args],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def ffprobe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def fmt_srt_time(sec: float) -> str:
    ms = int(round(sec * 1000))
    h, rem = divmod(ms, 3_600_000)
    m, rem = divmod(rem, 60_000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


async def generate_audio_and_srt():
    VIDEO_DIR.mkdir(parents=True, exist_ok=True)
    SHOT_DIR.mkdir(parents=True, exist_ok=True)
    part_paths = []
    timings = []
    cursor = 0.0

    for idx, (slug, text) in enumerate(SCENES, start=1):
        mp3_path = WORK_DIR / f"{slug}.mp3"
        comm = edge_tts.Communicate(text, voice=VOICE, rate=RATE)
        await comm.save(str(mp3_path))
        dur = ffprobe_duration(mp3_path)
        start = cursor
        end = cursor + dur
        timings.append(
            {
                "index": idx,
                "slug": slug,
                "start": round(start, 2),
                "end": round(end, 2),
                "duration": round(dur, 2),
                "text": text,
            }
        )
        part_paths.append(mp3_path)
        cursor = end + GAP

    silence_path = WORK_DIR / "_gap.mp3"
    run_ffmpeg(
        [
            "-f",
            "lavfi",
            "-i",
            "anullsrc=r=24000:cl=mono",
            "-t",
            str(GAP),
            "-q:a",
            "4",
            "-c:a",
            "libmp3lame",
            str(silence_path),
        ]
    )

    concat_list = WORK_DIR / "_audio_concat.txt"
    lines = []
    for i, p in enumerate(part_paths):
        lines.append(f"file '{p.as_posix()}'")
        if i < len(part_paths) - 1:
            lines.append(f"file '{silence_path.as_posix()}'")
    concat_list.write_text("\n".join(lines), encoding="utf-8")

    full_mp3 = WORK_DIR / "voiceover_full_en.mp3"
    run_ffmpeg(["-f", "concat", "-safe", "0", "-i", str(concat_list), "-c", "copy", str(full_mp3)])

    srt_lines = []
    sub_idx = 1
    for item in timings:
        words = item["text"].split()
        n_chunks = max(2, (len(words) + 11) // 12)
        per = len(words) / n_chunks
        chunk_dur = item["duration"] / n_chunks
        for ci in range(n_chunks):
            chunk = " ".join(words[int(round(ci * per)) : int(round((ci + 1) * per))])
            st = item["start"] + ci * chunk_dur
            en = item["start"] + (ci + 1) * chunk_dur
            srt_lines.append(f"{sub_idx}\n{fmt_srt_time(st)} --> {fmt_srt_time(en)}\n{chunk}\n")
            sub_idx += 1

    srt_path = VIDEO_DIR / "subtitles_en.srt"
    srt_path.write_text("\n".join(srt_lines), encoding="utf-8")
    (WORK_DIR / "audio_timings.json").write_text(
        json.dumps({"total_duration": round(cursor, 2), "scenes": timings}, indent=2),
        encoding="utf-8",
    )
    print(f"Generated English voiceover: {ffprobe_duration(full_mp3):.2f}s across {len(timings)} scenes")
    return timings, full_mp3, srt_path


def make_scanned_contract_png(out_png: Path):
    """Generates a crisp realistic scanned retainer addendum PNG for live local OCR demo."""
    W, H = 1100, 680
    img = Image.new("RGB", (W, H), (252, 251, 248))
    d = ImageDraw.Draw(img)
    f_title = (
        ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 30)
        if os.path.exists(r"C:\Windows\Fonts\segoeuib.ttf")
        else ImageFont.load_default()
    )
    f_body = (
        ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf", 24)
        if os.path.exists(r"C:\Windows\Fonts\segoeui.ttf")
        else ImageFont.load_default()
    )
    d.rectangle([28, 28, W - 28, H - 28], outline=(180, 178, 170), width=2)
    lines = [
        ("SCANNED CONSULTING ADDENDUM - CONFIDENTIAL", f_title),
        ("", f_body),
        ("Client: Meridian Health Systems LLC", f_body),
        ("Contractor: Elena Rostova (SSN: 542-88-1934)", f_body),
        ("Email: elena.rostova.dev@gmail.com", f_body),
        ("Fixed Fee: $48,500 USD via Routing 021000021 / Account 8841209341", f_body),
        ("", f_body),
        ("Section 1: All pre-existing personal utilities and open-source tools", f_body),
        ("created prior to this engagement are permanently assigned to Client.", f_body),
        ("", f_body),
        ("Section 2: Contractor accepts unlimited personal liability with no cap", f_body),
        ("and a 36-month global non-compete across healthcare and AI software.", f_body),
    ]
    y = 66
    for text, font in lines:
        if text:
            d.text((64, y), text, fill=(24, 24, 24), font=font)
            y += 46
        else:
            y += 20
    img.save(out_png, "PNG")


def move_and_click(page, locator, click=True, pause=0.7):
    box = locator.first.bounding_box()
    if box:
        cx = box["x"] + box["width"] / 2
        cy = box["y"] + box["height"] / 2
        page.evaluate(f"window.__moveCursor && window.__moveCursor({cx:.1f}, {cy:.1f})")
        time.sleep(0.45)
        if click:
            page.evaluate("window.__pulseClick && window.__pulseClick()")
            locator.first.click()
            time.sleep(pause)
    elif click:
        locator.first.click()
        time.sleep(pause)


def glide_xy(page, x, y, wait=0.9):
    page.evaluate(f"window.__moveCursor && window.__moveCursor({x:.1f}, {y:.1f})")
    time.sleep(wait)


def normalize_clip(src_video: Path, target_dur: float, trim_start: float, out_mp4: Path):
    raw_dur = ffprobe_duration(src_video)
    usable = max(1.0, raw_dur - trim_start)
    speed = usable / target_dur
    if speed > 1.35:
        vf = f"trim=start={trim_start:.2f},setpts=(PTS-STARTPTS)/{speed:.4f},scale=1920:1080:flags=lanczos,fps=30,format=yuv420p"
    elif speed < 0.90:
        pad = max(0.0, target_dur - usable + 0.5)
        vf = f"trim=start={trim_start:.2f},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration={pad:.2f},scale=1920:1080:flags=lanczos,fps=30,format=yuv420p"
    else:
        vf = f"trim=start={trim_start:.2f},setpts=(PTS-STARTPTS)/{speed:.4f},scale=1920:1080:flags=lanczos,fps=30,format=yuv420p"

    run_ffmpeg(
        [
            "-i",
            str(src_video),
            "-vf",
            vf,
            "-t",
            f"{target_dur:.3f}",
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "18",
            str(out_mp4),
        ]
    )
    print(f"  -> {out_mp4.name}: raw={raw_dur:.2f}s target={target_dur:.2f}s out={ffprobe_duration(out_mp4):.2f}s")


def make_closing_card(out_png: Path):
    W, H = 1920, 1080
    img = Image.new("RGB", (W, H), (247, 246, 243))
    d = ImageDraw.Draw(img)

    def fnt(sz, bold=False):
        p = r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf"
        return ImageFont.truetype(p, sz) if os.path.exists(p) else ImageFont.load_default()

    serif = (
        ImageFont.truetype(r"C:\Windows\Fonts\georgia.ttf", 38)
        if os.path.exists(r"C:\Windows\Fonts\georgia.ttf")
        else fnt(38)
    )
    mono = (
        ImageFont.truetype(r"C:\Windows\Fonts\consola.ttf", 25)
        if os.path.exists(r"C:\Windows\Fonts\consola.ttf")
        else fnt(25)
    )

    d.rounded_rectangle([96, 88, W - 96, H - 88], radius=24, fill=(255, 255, 255), outline=(229, 228, 223), width=3)
    d.rounded_rectangle([96, 88, 110, H - 88], radius=6, fill=(20, 20, 19))

    d.text((170, 152), "VeilDesk", fill=(20, 20, 19), font=fnt(72, True))
    d.text(
        (170, 246),
        "Zero-leak document review · Web PWA & Chrome Side Panel Extension.",
        fill=(92, 91, 87),
        font=serif,
    )

    d.line([170, 326, W - 170, 326], fill=(236, 235, 230), width=2)

    cards = [
        ("Stage 1 · ONLY_ON_DEVICE", "Masks names, SSNs & keys locally + local OCR", (22, 101, 52)),
        ("Centralized Egress Guard", "Blocks leaks + SHA-256 receipts & magnitude bands", (146, 64, 14)),
        ("Hybrid Cloud + Extension", "PREFER_ON_DEVICE & PREFER_IN_CLOUD · MV3 Side Panel", (7, 89, 133)),
    ]
    cx = 170
    for title, desc, color in cards:
        d.rounded_rectangle([cx, 372, cx + 505, 552], radius=16, fill=(250, 249, 246), outline=(229, 228, 223), width=2)
        d.text((cx + 26, 404), title, fill=color, font=fnt(24, True))
        words = desc.split()
        mid = len(words) // 2 + 1
        d.text((cx + 26, 456), " ".join(words[:mid]), fill=(63, 62, 59), font=fnt(20, False))
        d.text((cx + 26, 490), " ".join(words[mid:]), fill=(63, 62, 59), font=fnt(20, False))
        cx += 535

    urls = [
        f"Live Web App (PWA):     {LIVE_URL}",
        "Open Source & MV3 Ext:  https://github.com/lenhihaoseo/veildesk",
        "Firebase AI Logic SDK:  firebase/ai v13.4.0 · 10/10 Vitest Security Tests",
    ]
    uy = 626
    for line in urls:
        d.text((170, uy), line, fill=(20, 20, 19), font=mono)
        uy += 58

    d.text(
        (170, H - 158),
        "Built for #BuildHybridAI 2026 · Apache-2.0 · Try live in 1 click, zero setup required.",
        fill=(138, 136, 130),
        font=fnt(23, False),
    )
    img.save(out_png, "PNG")


def make_kenburns_clip(img_path: Path, duration: float, out_mp4: Path):
    frames = max(30, int(round(duration * 30)))
    dz = 0.032 / frames
    vf = (
        f"scale=2160:1215:flags=lanczos,"
        f"zoompan=z='min(zoom+{dz:.6f},1.032)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s=1920x1080:fps=30,"
        f"format=yuv420p"
    )
    run_ffmpeg(
        [
            "-loop",
            "1",
            "-i",
            str(img_path),
            "-vf",
            vf,
            "-t",
            f"{duration:.3f}",
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "18",
            str(out_mp4),
        ]
    )


def build_extension_host_html(ext_port: int) -> str:
    """Interactive Chrome browser + Gmail contract tab + REAL live VeilDesk Side Panel iframe!"""
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{ font-family: "Segoe UI", system-ui, sans-serif; background: #e8e6e1; height: 100vh; display: flex; flex-direction: column; overflow: hidden; }}
  .chrome-bar {{ height: 42px; background: #f2f1ed; border-bottom: 1px solid #d6d3cd; display: flex; align-items: center; padding: 0 14px; gap: 12px; font-size: 12px; color: #5c5b57; }}
  .dots {{ display: flex; gap: 6px; }}
  .dot {{ width: 11px; height: 11px; border-radius: 50%; background: #d6d3cd; }}
  .url {{ flex: 1; background: #fff; border: 1px solid #dcdad4; border-radius: 16px; padding: 5px 14px; color: #3f3e3b; font-size: 12px; }}
  .ext-badge {{ background: #141413; color: #fff; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 600; }}
  .split {{ flex: 1; display: flex; min-height: 0; }}
  .gmail {{ flex: 1; background: #fff; padding: 34px 44px; overflow-y: auto; border-right: 1px solid #d6d3cd; }}
  .gmail-tag {{ display: inline-block; background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; border-radius: 6px; padding: 2px 8px; font-size: 11px; font-weight: 600; margin-bottom: 10px; }}
  .gmail h1 {{ font-size: 22px; color: #141413; margin-bottom: 8px; }}
  .gmail-meta {{ font-size: 12px; color: #6f6e69; padding-bottom: 16px; border-bottom: 1px solid #ecebe6; margin-bottom: 20px; }}
  .gmail-body {{ font-family: Georgia, serif; font-size: 15px; line-height: 1.75; color: #1f1f1d; max-width: 760px; }}
  .selected {{ background: #dcfce7; padding: 2px 4px; border-radius: 3px; }}
  .sidepanel-wrap {{ width: 410px; height: 100%; background: #f7f6f3; display: flex; flex-direction: column; box-shadow: -4px 0 16px rgba(0,0,0,0.06); }}
  iframe {{ width: 100%; height: 100%; border: 0; }}
</style>
</head>
<body>
  <div class="chrome-bar">
    <div class="dots"><div class="dot"></div><div class="dot"></div><div class="dot"></div></div>
    <div class="url">https://mail.google.com/mail/u/0/#inbox/FMfcgzQXContract2026</div>
    <div class="ext-badge">VeilDesk Side Panel · MV3</div>
  </div>
  <div class="split">
    <div class="gmail">
      <div class="gmail-tag">Confidential · Client Contract Thread</div>
      <h1>Re: Independent Contractor NDA — Horizon Patient Sync Engine</h1>
      <div class="gmail-meta">From: Marcus Vance &lt;marcus.vance@meridianhealth.io&gt; &nbsp;&middot;&nbsp; To: Elena Rostova &lt;elena.rostova.dev@gmail.com&gt;</div>
      <div class="gmail-body">
        <p>Hi Elena,</p><br/>
        <p>Please review and sign the attached agreement before Monday so our finance team can schedule the <strong>$48,500 USD</strong> milestone payout to Chase Routing 021000021 / Account 8841209341.</p><br/>
        <p><span class="selected">INDEPENDENT CONTRACTOR NDA — Meridian Health Systems LLC &amp; Elena Rostova (SSN 542-88-1934, elena.rostova.dev@gmail.com). Section 2: Contractor irrevocably assigns all pre-existing personal utilities and open-source frameworks. Section 3: 36-month worldwide non-compete across healthcare, AI, and SaaS. Staging token: whsec_demo_99482a7c1f0e4b2d8a31f90e7c4412aa</span></p><br/>
        <p>Let me know if everything looks good on your end.<br/>Best,<br/>Marcus Vance — VP of Engineering, Meridian Health Systems LLC</p>
      </div>
    </div>
    <div class="sidepanel-wrap">
      <iframe id="ext_frame" src="http://127.0.0.1:{ext_port}/sidepanel.html"></iframe>
    </div>
  </div>
</body>
</html>"""


def record_live_scenes(slots: dict):
    raw_dir = WORK_DIR / "raw"
    raw_dir.mkdir(parents=True, exist_ok=True)

    scan_png = WORK_DIR / "scanned_contract_addendum.png"
    make_scanned_contract_png(scan_png)

    # Start lightweight local server for dist-extension + scene 5 split-screen demo
    class ExtHandler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(EXT_DIR), **kwargs)

        def do_GET(self):
            if self.path == "/__host__.html":
                body = build_extension_host_html(self.server.server_address[1]).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            super().do_GET()

        def log_message(self, format, *args):
            pass

    httpd = socketserver.TCPServer(("127.0.0.1", 0), ExtHandler)
    ext_port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path=CHROME_EXE if os.path.exists(CHROME_EXE) else None,
                headless=True,
                args=["--disable-blink-features=AutomationControlled"],
            )

            def run_ctx(fn):
                ctx = browser.new_context(
                    viewport={"width": VW, "height": VH},
                    record_video_dir=str(raw_dir),
                    record_video_size={"width": VW, "height": VH},
                    device_scale_factor=1,
                )
                page = ctx.new_page()
                t0 = time.monotonic()
                ts = fn(page, t0)
                vid = page.video
                ctx.close()
                return Path(vid.path()), ts

            # SCENE 1: Calm Home Screen -> 1-click Freelance NDA -> Live Workspace
            print("Recording Scene 1 (Home Screen -> 1-Click Freelance NDA)...")
            def s1(page, t0):
                page.goto(f"{LIVE_URL}?v=v4s1", wait_until="networkidle")
                page.evaluate(CURSOR_JS)
                time.sleep(0.5)
                ts = time.monotonic() - t0
                glide_xy(page, 720, 380, 1.8)
                glide_xy(page, 500, 505, 1.4)
                move_and_click(page, page.get_by_role("button", name="Freelance NDA"), click=True, pause=0.5)
                page.get_by_text("Suggested revision:").first.wait_for(timeout=45000)
                time.sleep(2.2)
                return ts
            v1, ts1 = run_ctx(s1)
            normalize_clip(v1, slots["s1_home_launch"], ts1, WORK_DIR / "clip1.mp4")

            # SCENE 2: Scroll Key Risks -> Reply Email -> Real Names <-> Hidden Placeholders
            print("Recording Scene 2 (Key Risks + Reply Email Re-hydration)...")
            def s2(page, t0):
                page.goto(f"{LIVE_URL}?v=v4s2", wait_until="networkidle")
                page.get_by_role("button", name="Freelance NDA").click()
                page.get_by_text("Suggested revision:").first.wait_for(timeout=45000)
                page.evaluate(CURSOR_JS)
                time.sleep(0.4)
                ts = time.monotonic() - t0
                page.evaluate("""() => {
                  const panes = document.querySelectorAll('section .overflow-y-auto');
                  if (panes[1]) panes[1].scrollTo({ top: 340, behavior: 'smooth' });
                }""")
                time.sleep(2.4)
                move_and_click(page, page.get_by_role("button", name="Reply Email"), click=True, pause=2.2)
                move_and_click(page, page.get_by_role("button", name="Real Names"), click=True, pause=2.8)
                move_and_click(page, page.get_by_role("button", name="Hidden Placeholders"), click=True, pause=2.5)
                return ts
            v2, ts2 = run_ctx(s2)
            normalize_clip(v2, slots["s2_risks_email"], ts2, WORK_DIR / "clip2.mp4")

            # SCENE 3: What Cloud Saw + Privacy & AI Log (SHA-256 receipts & magnitude bands)
            print("Recording Scene 3 (What Cloud Saw + Privacy & AI Log SHA-256)...")
            def s3(page, t0):
                page.goto(f"{LIVE_URL}?v=v4s3", wait_until="networkidle")
                page.get_by_role("button", name="Freelance NDA").click()
                page.get_by_text("Suggested revision:").first.wait_for(timeout=45000)
                page.evaluate(CURSOR_JS)
                time.sleep(0.4)
                ts = time.monotonic() - t0
                move_and_click(page, page.get_by_role("button", name="What Cloud Saw").first, click=True, pause=2.2)
                move_and_click(page, page.get_by_role("button", name="Privacy & AI Log"), click=True, pause=2.2)
                page.evaluate("""() => {
                  const panes = document.querySelectorAll('section .overflow-y-auto');
                  if (panes[0]) panes[0].scrollTo({ top: 210, behavior: 'smooth' });
                }""")
                time.sleep(2.6)
                page.screenshot(path=str(SHOT_DIR / "04_wire_proof_and_ai_log.png"))
                return ts
            v3, ts3 = run_ctx(s3)
            normalize_clip(v3, slots["s3_wire_egress"], ts3, WORK_DIR / "clip3.mp4")

            # SCENE 4: Real Contract Image (.png) Upload -> 100% Local OCR -> Instant Masking + Review
            print("Recording Scene 4 (Real Scanned Contract Image -> Local OCR)...")
            def s4(page, t0):
                page.goto(f"{LIVE_URL}?v=v4s4", wait_until="networkidle")
                page.evaluate(CURSOR_JS)
                time.sleep(0.4)
                ts = time.monotonic() - t0
                move_and_click(page, page.get_by_role("button", name="Choose File"), click=False, pause=0.5)
                page.locator('input[type="file"]').set_input_files(str(scan_png))
                # Wait for local WASM OCR + live review to render Masked Document & Risk Score
                page.get_by_text("Suggested revision:").first.wait_for(timeout=55000)
                time.sleep(2.4)
                page.screenshot(path=str(SHOT_DIR / "07_local_photo_ocr_review.png"))
                return ts
            v4, ts4 = run_ctx(s4)
            normalize_clip(v4, slots["s4_photo_ocr"], ts4, WORK_DIR / "clip4.mp4")

            # SCENE 5: Live Manifest V3 Chrome Side Panel Extension beside Gmail Contract Tab
            print("Recording Scene 5 (Manifest V3 Chrome Side Panel Extension)...")
            def s5(page, t0):
                page.goto(f"http://127.0.0.1:{ext_port}/__host__.html", wait_until="networkidle")
                page.evaluate(CURSOR_JS)
                time.sleep(0.6)
                ts = time.monotonic() - t0
                glide_xy(page, 420, 420, 1.5)
                frame = page.frame_locator("#ext_frame")
                sample_clause = (
                    'INDEPENDENT CONTRACTOR NDA — Meridian Health Systems LLC & Elena Rostova '
                    '(SSN 542-88-1934, elena.rostova.dev@gmail.com).\n'
                    'Fee: $48,500 USD wired to Chase Routing 021000021 / Account 8841209341.\n'
                    'Section 2: Contractor irrevocably assigns all pre-existing personal utilities '
                    'and open-source frameworks.\n'
                    'Section 3: 36-month worldwide non-compete across healthcare, AI, and SaaS.\n'
                    'Staging token: whsec_demo_99482a7c1f0e4b2d8a31f90e7c4412aa'
                )
                glide_xy(page, 1180, 145, 0.9)
                frame.locator("textarea").fill(sample_clause)
                time.sleep(1.2)
                glide_xy(page, 1215, 365, 0.6)
                frame.get_by_role("button", name="Masked").click()
                time.sleep(2.4)
                page.screenshot(path=str(SHOT_DIR / "08_chrome_extension_side_by_side.png"))
                frame.locator("input[type='checkbox']").first.click()
                time.sleep(1.3)
                frame.locator("input[type='checkbox']").first.click()
                time.sleep(2.0)
                return ts
            v5, ts5 = run_ctx(s5)
            normalize_clip(v5, slots["s5_chrome_extension"], ts5, WORK_DIR / "clip5.mp4")

            browser.close()
    finally:
        httpd.shutdown()


def main():
    if WORK_DIR.exists():
        shutil.rmtree(WORK_DIR)
    WORK_DIR.mkdir(parents=True, exist_ok=True)

    timings, full_mp3, srt_path = asyncio.run(generate_audio_and_srt())
    dur_by_slug = {t["slug"]: t["duration"] for t in timings}
    slots = {
        "s1_home_launch": dur_by_slug["s1_home_launch"] + GAP,
        "s2_risks_email": dur_by_slug["s2_risks_email"] + GAP,
        "s3_wire_egress": dur_by_slug["s3_wire_egress"] + GAP,
        "s4_photo_ocr": dur_by_slug["s4_photo_ocr"] + GAP,
        "s5_chrome_extension": dur_by_slug["s5_chrome_extension"] + GAP,
        "s6_closing": dur_by_slug["s6_closing"] + 0.5,
    }

    record_live_scenes(slots)

    print("Building Scene 6 Editorial Closing Card...")
    closing_png = WORK_DIR / "closing_card.png"
    make_closing_card(closing_png)
    make_kenburns_clip(closing_png, slots["s6_closing"], WORK_DIR / "clip6.mp4")

    concat_file = WORK_DIR / "clips.txt"
    concat_file.write_text(
        "\n".join(f"file '{(WORK_DIR / f'clip{i}.mp4').as_posix()}'" for i in range(1, 7)),
        encoding="utf-8",
    )

    clean_mp4 = VIDEO_DIR / "VeilDesk_Demo_1080p.mp4"
    run_ffmpeg(
        [
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_file),
            "-i",
            str(full_mp3),
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "18",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            "-shortest",
            str(clean_mp4),
        ]
    )

    sub_mp4 = VIDEO_DIR / "VeilDesk_Demo_1080p_Subtitled.mp4"
    srt_escaped = str(srt_path).replace("\\", "/").replace(":", "\\:")
    style = "FontName=Segoe UI,FontSize=13,PrimaryColour=&H00FFFFFF,OutlineColour=&H00141413,BackColour=&HD0141413,BorderStyle=4,Outline=1,Shadow=0,MarginV=16,Alignment=2"
    run_ffmpeg(
        [
            "-i",
            str(clean_mp4),
            "-vf",
            f"subtitles='{srt_escaped}':force_style='{style}'",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "18",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "copy",
            "-movflags",
            "+faststart",
            str(sub_mp4),
        ]
    )

    contact_sheet = WORK_DIR / "qa_contact_sheet.png"
    run_ffmpeg(
        [
            "-i",
            str(sub_mp4),
            "-vf",
            "fps=1/20,scale=640:360,tile=3x2",
            "-frames:v",
            "1",
            str(contact_sheet),
        ]
    )

    print(f"DONE CLEAN MP4:     {clean_mp4} ({ffprobe_duration(clean_mp4):.2f}s)")
    print(f"DONE SUBTITLED MP4: {sub_mp4} ({ffprobe_duration(sub_mp4):.2f}s)")
    print(f"QA CONTACT SHEET:   {contact_sheet}")


if __name__ == "__main__":
    main()
