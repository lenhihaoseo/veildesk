"""
Automated 1080p YouTube-ready Devpost Demo Video Producer for VeilDesk (#BuildHybridAI 2026).
- Generates neural English narration (edge-tts en-US-AndrewNeural) + synced SRT subtitles.
- Records LIVE interactive footage against the deployed HTTPS URL using Playwright + Chrome.
- Produces both clean and burned-in subtitled 1080p 30fps H.264 MP4s (~1m55s, strictly < 3:00).
"""
import asyncio
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

import edge_tts
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(r"d:\EarnMoney\03_hackathons\2026-12_buildhybridai-veildesk")
VIDEO_DIR = ROOT / "submission" / "video"
SHOT_DIR = ROOT / "submission" / "screenshots"
WORK_DIR = Path(
    r"C:\Users\HP\.gemini\antigravity\brain\b50b0fca-c613-49e0-b7ee-221a4008c0ce\scratch\veildesk_video_build"
)
CHROME_EXE = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
LIVE_URL = os.environ.get("VEILDESK_LIVE_URL", "https://lenhihaoseo.github.io/veildesk/")

VW, VH = 1440, 810  # 16:9 viewport -> cleanly scaled to 1920x1080
VOICE = "en-US-AndrewNeural"
RATE = "+4%"
GAP = 0.55

SCENES = [
    (
        "s1_hook",
        "Every day, freelancers, clinicians, and security teams need frontier cloud AI to spot dangerous contract clauses or compliance leaks, yet cannot upload raw NDAs, patient records, or live API keys to the cloud. Meet VeilDesk: a Split-Brain Privacy Firewall powered by Firebase AI Logic Hybrid Inference.",
    ),
    (
        "s2_pipeline",
        "Click Run Full Split-Brain Pipeline on this realistic freelance NDA. Stage One locks to ONLY_ON_DEVICE so raw secrets never leave browser memory. Stage Two runs PREFER_ON_DEVICE quick risk triage, flagging a critical 95 out of 100 risk score. Stage Three runs PREFER_IN_CLOUD deep redlining on strictly redacted tokens—completing end to end in seconds.",
    ),
    (
        "s3_wire_rehydrate",
        "Inspect the Cloud Payload Wire Proof tab: zero real names, Social Security numbers, bank accounts, or Stripe keys ever crossed the network boundary. Now toggle between Raw Cloud Tokens and Local Re-hydration—VeilDesk restores real entity names strictly inside your browser to produce a ready-to-send negotiation email.",
    ),
    (
        "s4_trace_vault",
        "Open the live Telemetry Trace to verify every Firebase AI Logic call—showing each requested InferenceMode, the real response inferenceSource, latency, and exact redacted bytes sent. Users can also mask custom project codenames like Horizon on the fly with instant pre-flight verification.",
    ),
    (
        "s5_healthcare_offline",
        "Switch to the Clinical Discharge scenario containing patient identifiers and a dangerous Warfarin plus Ibuprofen interaction. Even when toggled to Offline Local Mode, Stage One keeps zero bytes on the wire while Firebase AI Logic cleanly routes between Chrome Gemini Nano on-device and Gemini Cloud when back online.",
    ),
    (
        "s6_closing",
        "VeilDesk turns Firebase AI Logic Hybrid Inference into a provable zero-leak architecture—open source under Apache 2.0, installable as an offline PWA, and live today at lenhihaoseo.github.io/veildesk.",
    ),
]

CURSOR_JS = """
(() => {
  if (document.getElementById('__demo_cursor')) return;
  const st = document.createElement('style');
  st.textContent = `
    #__demo_cursor {
      position: fixed; top: 0; left: 0; width: 22px; height: 22px;
      margin: -11px 0 0 -11px; border-radius: 50%;
      background: rgba(52, 211, 153, 0.30);
      border: 2.5px solid #34d399;
      pointer-events: none; z-index: 2147483647;
      transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), background 0.15s;
      transform: translate3d(720px, 405px, 0);
      box-shadow: 0 0 16px rgba(52, 211, 153, 0.5);
    }
    #__demo_cursor.clicking {
      background: rgba(56, 189, 248, 0.80);
      border-color: #38bdf8;
      transform: var(--pos) scale(0.70) !important;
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

    # Generate crisp 2-line max SRT chunks per scene
    srt_lines = []
    sub_idx = 1
    for item in timings:
        words = item["text"].split()
        mid = len(words) // 2
        chunks = [" ".join(words[:mid]), " ".join(words[mid:])]
        half_dur = item["duration"] / 2.0
        for ci, chunk in enumerate(chunks):
            st = item["start"] + ci * half_dur
            en = item["start"] + (ci + 1) * half_dur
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


def move_and_click(page, locator, click=True, pause=0.7):
    box = locator.bounding_box()
    if box:
        cx = box["x"] + box["width"] / 2
        cy = box["y"] + box["height"] / 2
        page.evaluate(f"window.__moveCursor && window.__moveCursor({cx:.1f}, {cy:.1f})")
        time.sleep(0.45)
        if click:
            page.evaluate("window.__pulseClick && window.__pulseClick()")
            locator.click()
            time.sleep(pause)
    elif click:
        locator.click()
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
    img = Image.new("RGB", (W, H), (2, 6, 23))
    d = ImageDraw.Draw(img)

    def fnt(sz, bold=False):
        p = r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf"
        return ImageFont.truetype(p, sz) if os.path.exists(p) else ImageFont.load_default()

    mono = (
        ImageFont.truetype(r"C:\Windows\Fonts\consola.ttf", 26)
        if os.path.exists(r"C:\Windows\Fonts\consola.ttf")
        else fnt(26)
    )

    # Dark glass card border
    d.rounded_rectangle([96, 96, W - 96, H - 96], radius=28, fill=(15, 23, 42), outline=(30, 41, 59), width=3)
    d.rounded_rectangle([96, 96, 114, H - 96], radius=8, fill=(16, 185, 129))

    d.text((170, 165), "VeilDesk", fill=(255, 255, 255), font=fnt(72, True))
    d.rounded_rectangle([490, 184, 830, 236], radius=24, fill=(6, 78, 59), outline=(16, 185, 129), width=2)
    d.text((520, 194), "FIREBASE HYBRID AI", fill=(110, 231, 183), font=fnt(24, True))
    d.text(
        (170, 260),
        "Zero-Leak Privacy Firewall & Split-Brain Document Negotiator",
        fill=(148, 163, 184),
        font=fnt(32, False),
    )

    d.line([170, 336, W - 170, 336], fill=(30, 41, 59), width=2)

    cards = [
        ("Stage 1 · ONLY_ON_DEVICE", "0 Bytes Raw PII Leaked", (16, 185, 129)),
        ("Stage 2 · PREFER_ON_DEVICE", "Offline Instant Risk Triage", (251, 191, 36)),
        ("Stage 3 · PREFER_IN_CLOUD", "Redacted Frontier Redlines", (56, 189, 248)),
    ]
    cx = 170
    for title, desc, color in cards:
        d.rounded_rectangle([cx, 385, cx + 505, 560], radius=18, fill=(2, 6, 23), outline=(51, 65, 85), width=2)
        d.text((cx + 28, 420), title, fill=color, font=fnt(27, True))
        d.text((cx + 28, 476), desc, fill=(226, 232, 240), font=fnt(24, False))
        cx += 535

    urls = [
        f"Live Demo (HTTPS PWA):  {LIVE_URL}",
        "Open Source (Apache-2.0): https://github.com/lenhihaoseo/veildesk",
        "SDK Stack:              firebase/ai v13.4.0 · Chrome Gemini Nano + Gemini Cloud",
    ]
    uy = 640
    for line in urls:
        d.text((170, uy), line, fill=(226, 232, 240), font=mono)
        uy += 62

    d.text(
        (170, H - 175),
        "Built for #BuildHybridAI 2026 · Try live right now with 1-click sample scenarios.",
        fill=(100, 116, 139),
        font=fnt(24, False),
    )
    img.save(out_png, "PNG")


def make_kenburns_clip(img_path: Path, duration: float, out_mp4: Path):
    frames = max(30, int(round(duration * 30)))
    dz = 0.04 / frames
    vf = (
        f"scale=2160:1215:flags=lanczos,"
        f"zoompan=z='min(zoom+{dz:.6f},1.04)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s=1920x1080:fps=30,"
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


def record_live_scenes(slots: dict):
    raw_dir = WORK_DIR / "raw"
    raw_dir.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=CHROME_EXE if os.path.exists(CHROME_EXE) else None,
            headless=True,
            args=["--disable-blink-features=AutomationControlled"],
        )

        # We keep ONE continuous browser context for Scenes 1-4 so the live pipeline state flows seamlessly!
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

        print("Recording Scene 1 (Hook & Split-Brain Overview on Live HTTPS)...")
        def s1(page, t0):
            page.goto(LIVE_URL, wait_until="networkidle")
            page.evaluate(CURSOR_JS)
            time.sleep(0.5)
            ts = time.monotonic() - t0
            glide_xy(page, 280, 120, 2.2)   # 0 bytes raw secrets sent to cloud
            glide_xy(page, 620, 120, 2.2)   # 15 entities shielded locally
            glide_xy(page, 220, 420, 2.6)   # Raw NDA in Browser RAM
            glide_xy(page, 700, 440, 2.8)   # Local Privacy Vault
            glide_xy(page, 220, 720, 2.6)   # 3 InferenceMode buttons
            page.screenshot(path=str(SHOT_DIR / "01_live_workbench.png"))
            return ts
        v1, ts1 = run_ctx(s1)
        normalize_clip(v1, slots["s1_hook"], ts1, WORK_DIR / "clip1.mp4")

        print("Recording Scene 2 (Live Full Split-Brain Pipeline Execution)...")
        def s2(page, t0):
            page.goto(LIVE_URL, wait_until="networkidle")
            page.evaluate(CURSOR_JS)
            time.sleep(0.4)
            ts = time.monotonic() - t0
            move_and_click(page, page.get_by_role("button", name="Run Full Split-Brain Pipeline"), click=True, pause=0.5)
            # Wait for live completion
            page.get_by_role("button", name="Copy Email").wait_for(state="visible", timeout=45000)
            time.sleep(0.8)
            page.screenshot(path=str(SHOT_DIR / "02_live_full_results.png"))
            glide_xy(page, 1150, 320, 2.2)
            # Scroll analysis column smoothly to show findings + counter email
            page.evaluate("""() => {
              const cols = document.querySelectorAll('section');
              const rightScroll = cols[cols.length - 1]?.querySelector('.overflow-y-auto');
              if (rightScroll) rightScroll.scrollTo({ top: 340, behavior: 'smooth' });
            }""")
            time.sleep(2.4)
            page.evaluate("""() => {
              const cols = document.querySelectorAll('section');
              const rightScroll = cols[cols.length - 1]?.querySelector('.overflow-y-auto');
              if (rightScroll) rightScroll.scrollTo({ top: 760, behavior: 'smooth' });
            }""")
            time.sleep(2.5)
            return ts
        v2, ts2 = run_ctx(s2)
        normalize_clip(v2, slots["s2_pipeline"], ts2, WORK_DIR / "clip2.mp4")

        print("Recording Scene 3 (Wire Proof & Local Re-hydration Toggle)...")
        def s3(page, t0):
            page.goto(LIVE_URL, wait_until="networkidle")
            page.get_by_role("button", name="Run Full Split-Brain Pipeline").click()
            page.get_by_role("button", name="Copy Email").wait_for(state="visible", timeout=45000)
            page.evaluate(CURSOR_JS)
            time.sleep(0.4)
            ts = time.monotonic() - t0
            # Click Wire Proof tab in middle panel
            move_and_click(page, page.get_by_role("button", name="Wire Proof"), click=True, pause=2.4)
            page.evaluate("""() => {
              const mid = document.querySelectorAll('section')[2]?.querySelector('.overflow-y-auto');
              if (mid) mid.scrollTo({ top: 280, behavior: 'smooth' });
            }""")
            time.sleep(2.2)
            # Scroll right pane to counter-email so Re-hydration toggle is dramatically visible!
            page.evaluate("""() => {
              const right = document.querySelectorAll('section')[3]?.querySelector('.overflow-y-auto');
              if (right) right.scrollTo({ top: 900, behavior: 'smooth' });
            }""")
            time.sleep(1.5)
            # Flip to Raw Cloud Tokens
            move_and_click(page, page.get_by_role("button", name="Re-hydrated (Local Real Names)"), click=True, pause=2.8)
            page.screenshot(path=str(SHOT_DIR / "03_live_wire_and_tokens.png"))
            # Flip back to Re-hydrated Local Real Names
            move_and_click(page, page.get_by_role("button", name="Raw Cloud Output ([TOKENS])"), click=True, pause=2.8)
            return ts
        v3, ts3 = run_ctx(s3)
        normalize_clip(v3, slots["s3_wire_rehydrate"], ts3, WORK_DIR / "clip3.mp4")

        print("Recording Scene 4 (Live Telemetry Trace & Custom Manual Masking)...")
        def s4(page, t0):
            page.goto(LIVE_URL, wait_until="networkidle")
            page.get_by_role("button", name="Run Full Split-Brain Pipeline").click()
            page.get_by_role("button", name="Copy Email").wait_for(state="visible", timeout=45000)
            page.evaluate(CURSOR_JS)
            time.sleep(0.4)
            ts = time.monotonic() - t0
            move_and_click(page, page.get_by_role("button", name="Trace"), click=True, pause=3.2)
            page.screenshot(path=str(SHOT_DIR / "04_live_telemetry_trace.png"))
            glide_xy(page, 640, 230, 2.2)
            move_and_click(page, page.get_by_role("button", name="Trace"), click=True, pause=0.8)
            inp = page.locator("input[placeholder*='Mask extra']")
            move_and_click(page, inp, click=True, pause=0.3)
            inp.type("Horizon", delay=85)
            move_and_click(page, page.get_by_role("button", name="Mask", exact=True), click=True, pause=1.8)
            move_and_click(page, page.get_by_role("button", name="Masked Doc"), click=True, pause=2.6)
            return ts
        v4, ts4 = run_ctx(s4)
        normalize_clip(v4, slots["s4_trace_vault"], ts4, WORK_DIR / "clip4.mp4")

        print("Recording Scene 5 (Healthcare PHI Scenario + Offline Local Mode)...")
        def s5(page, t0):
            page.goto(LIVE_URL, wait_until="networkidle")
            page.evaluate(CURSOR_JS)
            time.sleep(0.4)
            ts = time.monotonic() - t0
            move_and_click(page, page.get_by_role("button", name="HEALTHCARE / PHI"), click=True, pause=1.4)
            move_and_click(page, page.get_by_role("button", name="2. Quick Audit"), click=True, pause=0.5)
            page.locator("text=STAGE 2 · QUICK TRIAGE").wait_for(state="visible", timeout=35000)
            time.sleep(2.2)
            page.screenshot(path=str(SHOT_DIR / "05_live_healthcare_phi.png"))
            # Toggle Offline Sim (Local) in header + run Stage 1 ONLY_ON_DEVICE
            move_and_click(page, page.get_by_role("button", name="Hybrid Online"), click=True, pause=1.8)
            move_and_click(page, page.get_by_role("button", name="1. Shield PII"), click=True, pause=2.4)
            glide_xy(page, 280, 120, 2.0)
            return ts
        v5, ts5 = run_ctx(s5)
        normalize_clip(v5, slots["s5_healthcare_offline"], ts5, WORK_DIR / "clip5.mp4")

        browser.close()


def main():
    if WORK_DIR.exists():
        shutil.rmtree(WORK_DIR)
    WORK_DIR.mkdir(parents=True, exist_ok=True)

    timings, full_mp3, srt_path = asyncio.run(generate_audio_and_srt())
    dur_by_slug = {t["slug"]: t["duration"] for t in timings}
    slots = {
        "s1_hook": dur_by_slug["s1_hook"] + GAP,
        "s2_pipeline": dur_by_slug["s2_pipeline"] + GAP,
        "s3_wire_rehydrate": dur_by_slug["s3_wire_rehydrate"] + GAP,
        "s4_trace_vault": dur_by_slug["s4_trace_vault"] + GAP,
        "s5_healthcare_offline": dur_by_slug["s5_healthcare_offline"] + GAP,
        "s6_closing": dur_by_slug["s6_closing"] + 0.5,
    }

    record_live_scenes(slots)

    print("Building Scene 6 Closing Card...")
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
    style = "FontName=Segoe UI,FontSize=18,PrimaryColour=&H00FFFFFF,OutlineColour=&H00020617,BackColour=&HB8020617,BorderStyle=4,Outline=1,Shadow=0,MarginV=22,Alignment=2"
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
