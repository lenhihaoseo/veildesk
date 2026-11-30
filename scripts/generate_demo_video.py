"""
Automated 1080p YouTube-ready Devpost Demo Video Producer for VeilDesk (#BuildHybridAI 2026).
Updated for the calm Paper & Ink editorial 2-pane document review UI.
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
    r"C:\Users\HP\.gemini\antigravity\brain\b50b0fca-c613-49e0-b7ee-221a4008c0ce\scratch\veildesk_video_v2"
)
CHROME_EXE = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
LIVE_URL = os.environ.get("VEILDESK_LIVE_URL", "https://lenhihaoseo.github.io/veildesk/")

VW, VH = 1440, 810
VOICE = "en-US-AndrewNeural"
RATE = "+4%"
GAP = 0.55

SCENES = [
    (
        "s1_hook",
        "Freelancers, clinicians, and security teams need frontier cloud AI to spot dangerous contract traps or compliance risks, yet cannot upload raw NDAs, patient records, or secret keys to cloud servers. Meet VeilDesk: a calm, zero-leak document workspace powered by Firebase AI Logic Hybrid Inference.",
    ),
    (
        "s2_analyze",
        "Open any confidential document and click Analyze Safely. Stage One locks to ONLY_ON_DEVICE so names, SSNs, bank details, and keys are masked locally in browser memory. Stage Two runs PREFER_ON_DEVICE quick triage, and Stage Three escalates strictly masked tokens to Firebase Cloud for clause-by-clause redlines.",
    ),
    (
        "s3_email_rehydrate",
        "Switch to Reply Email for a ready-to-send counter-proposal. Click the local re-hydration toggle to compare what Firebase Cloud actually returned—only placeholder tokens like ORG_1 and PERSON_1—against real entity names restored privately inside your browser.",
    ),
    (
        "s4_wire_audit",
        "Open Cloud Wire Proof to inspect the exact bytes sent over the network—zero real names, SSNs, or account numbers ever crossed the wire. In the Hybrid Audit tab, verify each requested InferenceMode alongside the real response inferenceSource and latency.",
    ),
    (
        "s5_clinical_offline",
        "Switch to the Clinical Note scenario with patient identifiers and a dangerous Warfarin plus Ibuprofen interaction. VeilDesk catches the 92 out of 100 clinical risk while hiding all 11 PHI details locally—and supports one-click Offline Mode plus Chrome Gemini Nano warm-up right in Engine Settings.",
    ),
    (
        "s6_closing",
        "VeilDesk makes Firebase AI Logic Hybrid Inference immediately useful and provably private—open source under Apache 2.0, installable as an offline PWA, and live today at lenhihaoseo.github.io/veildesk.",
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
        ImageFont.truetype(r"C:\Windows\Fonts\georgia.ttf", 40)
        if os.path.exists(r"C:\Windows\Fonts\georgia.ttf")
        else fnt(40)
    )
    mono = (
        ImageFont.truetype(r"C:\Windows\Fonts\consola.ttf", 26)
        if os.path.exists(r"C:\Windows\Fonts\consola.ttf")
        else fnt(26)
    )

    d.rounded_rectangle([96, 96, W - 96, H - 96], radius=24, fill=(255, 255, 255), outline=(229, 228, 223), width=3)
    d.rounded_rectangle([96, 96, 110, H - 96], radius=6, fill=(20, 20, 19))

    d.text((170, 165), "VeilDesk", fill=(20, 20, 19), font=fnt(72, True))
    d.text(
        (170, 260),
        "Private document review powered by Firebase AI Logic Hybrid Inference.",
        fill=(92, 91, 87),
        font=serif,
    )

    d.line([170, 345, W - 170, 345], fill=(236, 235, 230), width=2)

    cards = [
        ("Stage 1 · ONLY_ON_DEVICE", "Masks names, SSNs & keys locally (0 bytes leaked)", (22, 101, 52)),
        ("Stage 2 · PREFER_ON_DEVICE", "Instant offline-ready risk triage & auto fallback", (146, 64, 14)),
        ("Stage 3 · PREFER_IN_CLOUD", "Deep redlines & reply email on masked tokens only", (7, 89, 133)),
    ]
    cx = 170
    for title, desc, color in cards:
        d.rounded_rectangle([cx, 395, cx + 505, 575], radius=16, fill=(250, 249, 246), outline=(229, 228, 223), width=2)
        d.text((cx + 26, 428), title, fill=color, font=fnt(25, True))
        # Wrap desc cleanly
        words = desc.split()
        mid = len(words) // 2 + 1
        d.text((cx + 26, 480), " ".join(words[:mid]), fill=(63, 62, 59), font=fnt(21, False))
        d.text((cx + 26, 514), " ".join(words[mid:]), fill=(63, 62, 59), font=fnt(21, False))
        cx += 535

    urls = [
        f"Live Demo (HTTPS PWA):   {LIVE_URL}",
        "Open Source (Apache-2.0): https://github.com/lenhihaoseo/veildesk",
        "Runtime Stack:           firebase/ai v13.4.0 · Chrome Gemini Nano + Gemini Cloud",
    ]
    uy = 650
    for line in urls:
        d.text((170, uy), line, fill=(20, 20, 19), font=mono)
        uy += 60

    d.text(
        (170, H - 170),
        "Built for #BuildHybridAI 2026 · Zero setup required — click Analyze Safely to try live.",
        fill=(138, 136, 130),
        font=fnt(23, False),
    )
    img.save(out_png, "PNG")


def make_kenburns_clip(img_path: Path, duration: float, out_mp4: Path):
    frames = max(30, int(round(duration * 30)))
    dz = 0.035 / frames
    vf = (
        f"scale=2160:1215:flags=lanczos,"
        f"zoompan=z='min(zoom+{dz:.6f},1.035)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s=1920x1080:fps=30,"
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

        print("Recording Scene 1 (Calm Editorial Workspace Overview)...")
        def s1(page, t0):
            page.goto(f"{LIVE_URL}?v=s1", wait_until="networkidle")
            page.evaluate(CURSOR_JS)
            time.sleep(0.5)
            ts = time.monotonic() - t0
            page.screenshot(path=str(SHOT_DIR / "01_live_workbench.png"))
            glide_xy(page, 350, 320, 2.5)
            glide_xy(page, 1020, 340, 2.8)
            glide_xy(page, 620, 120, 2.2)
            return ts
        v1, ts1 = run_ctx(s1)
        normalize_clip(v1, slots["s1_hook"], ts1, WORK_DIR / "clip1.mp4")

        print("Recording Scene 2 (Live Analyze Safely Execution + Key Risks)...")
        def s2(page, t0):
            page.goto(f"{LIVE_URL}?v=s2", wait_until="networkidle")
            page.evaluate(CURSOR_JS)
            time.sleep(0.4)
            ts = time.monotonic() - t0
            move_and_click(page, page.get_by_role("button", name="Analyze Safely"), click=True, pause=0.5)
            page.get_by_role("button", name="Reply Email").wait_for(state="visible", timeout=45000)
            time.sleep(1.2)
            page.screenshot(path=str(SHOT_DIR / "02_live_full_results.png"))
            glide_xy(page, 360, 420, 2.2)
            page.evaluate("""() => {
              const panes = document.querySelectorAll('section .overflow-y-auto');
              if (panes[1]) panes[1].scrollTo({ top: 380, behavior: 'smooth' });
            }""")
            time.sleep(2.8)
            return ts
        v2, ts2 = run_ctx(s2)
        normalize_clip(v2, slots["s2_analyze"], ts2, WORK_DIR / "clip2.mp4")

        print("Recording Scene 3 (Reply Email + Real Names vs Cloud Tokens Toggle)...")
        def s3(page, t0):
            page.goto(f"{LIVE_URL}?v=s3", wait_until="networkidle")
            page.get_by_role("button", name="Analyze Safely").first.click()
            page.get_by_role("button", name="Reply Email").wait_for(state="visible", timeout=45000)
            page.evaluate(CURSOR_JS)
            time.sleep(0.4)
            ts = time.monotonic() - t0
            move_and_click(page, page.get_by_role("button", name="Reply Email"), click=True, pause=2.4)
            page.screenshot(path=str(SHOT_DIR / "03_live_reply_email.png"))
            move_and_click(page, page.get_by_role("button", name="Real Names (Local)"), click=True, pause=2.8)
            move_and_click(page, page.get_by_role("button", name="Cloud Tokens ([ORG_1])"), click=True, pause=2.6)
            return ts
        v3, ts3 = run_ctx(s3)
        normalize_clip(v3, slots["s3_email_rehydrate"], ts3, WORK_DIR / "clip3.mp4")

        print("Recording Scene 4 (Cloud Wire Proof + Hybrid Audit Log)...")
        def s4(page, t0):
            page.goto(f"{LIVE_URL}?v=s4", wait_until="networkidle")
            page.get_by_role("button", name="Analyze Safely").first.click()
            page.get_by_role("button", name="Reply Email").wait_for(state="visible", timeout=45000)
            page.evaluate(CURSOR_JS)
            time.sleep(0.4)
            ts = time.monotonic() - t0
            move_and_click(page, page.get_by_role("button", name="Cloud Wire Proof"), click=True, pause=2.4)
            page.evaluate("""() => {
              const panes = document.querySelectorAll('section .overflow-y-auto');
              if (panes[0]) panes[0].scrollTo({ top: 300, behavior: 'smooth' });
            }""")
            time.sleep(2.0)
            move_and_click(page, page.locator("button:has-text('Hybrid Audit')"), click=True, pause=2.8)
            page.screenshot(path=str(SHOT_DIR / "04_live_wire_and_audit.png"))
            return ts
        v4, ts4 = run_ctx(s4)
        normalize_clip(v4, slots["s4_wire_audit"], ts4, WORK_DIR / "clip4.mp4")

        print("Recording Scene 5 (Clinical Note PHI + Offline Mode & Engine Modal)...")
        def s5(page, t0):
            page.goto(f"{LIVE_URL}?v=s5", wait_until="networkidle")
            page.evaluate(CURSOR_JS)
            time.sleep(0.4)
            ts = time.monotonic() - t0
            move_and_click(page, page.get_by_role("button", name="Clinical Note"), click=True, pause=1.2)
            move_and_click(page, page.get_by_role("button", name="Quick Triage Only"), click=True, pause=0.5)
            page.locator("text=Immediate Red Flags").wait_for(state="visible", timeout=35000)
            time.sleep(2.2)
            page.screenshot(path=str(SHOT_DIR / "05_live_clinical_phi.png"))
            move_and_click(page, page.get_by_role("button", name="Hybrid Cloud"), click=True, pause=1.6)
            move_and_click(page, page.get_by_role("button", name="Engine"), click=True, pause=2.4)
            return ts
        v5, ts5 = run_ctx(s5)
        normalize_clip(v5, slots["s5_clinical_offline"], ts5, WORK_DIR / "clip5.mp4")

        browser.close()


def main():
    if WORK_DIR.exists():
        shutil.rmtree(WORK_DIR)
    WORK_DIR.mkdir(parents=True, exist_ok=True)

    timings, full_mp3, srt_path = asyncio.run(generate_audio_and_srt())
    dur_by_slug = {t["slug"]: t["duration"] for t in timings}
    slots = {
        "s1_hook": dur_by_slug["s1_hook"] + GAP,
        "s2_analyze": dur_by_slug["s2_analyze"] + GAP,
        "s3_email_rehydrate": dur_by_slug["s3_email_rehydrate"] + GAP,
        "s4_wire_audit": dur_by_slug["s4_wire_audit"] + GAP,
        "s5_clinical_offline": dur_by_slug["s5_clinical_offline"] + GAP,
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
            "fps=1/19,scale=640:360,tile=3x2",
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
