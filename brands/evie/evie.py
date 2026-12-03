#!/usr/bin/env python3
"""EVIE studio CLI: footage analysis, branded 9:16 render, publish texts, weekly stats.

Requires: Python 3.9+, ffmpeg/ffprobe on PATH, Pillow (pip install pillow).

  python evie.py analyze  <video or folder> [...] --out work/analysis
  python evie.py render   plans/my_plan.json [--out work/renders]
  python evie.py publish  plans/my_plan.json [--out work/renders]
  python evie.py report   stats/stats.csv [--week 2026-W50]
  python evie.py brandkit [--out work/brandkit]

Everything here runs locally with ffmpeg. Nothing is uploaded anywhere, and nothing
reads TikTok/Instagram analytics automatically: stats come from the CSV you fill in.
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import math
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
BRAND = HERE / "brand"
STYLE = json.loads((BRAND / "style.json").read_text(encoding="utf-8"))
W, H, FPS = STYLE["canvas"]["w"], STYLE["canvas"]["h"], STYLE["canvas"]["fps"]
VIDEO_EXT = {".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm"}


# ---------------------------------------------------------------- helpers
def color(name: str) -> str:
    return STYLE["palette"].get(name, name)


def font(kind: str) -> str:
    return str(BRAND / STYLE["fonts"][kind])


def run(cmd: list[str], capture: bool = False) -> str:
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.stderr.write(r.stderr[-2500:])
        raise SystemExit(f"ffmpeg failed: {' '.join(cmd[:6])} ...")
    return r.stdout if capture else ""


def probe(path: Path) -> dict:
    out = run(["ffprobe", "-v", "error", "-show_entries",
               "format=duration:stream=codec_type,width,height,r_frame_rate:stream_side_data=rotation",
               "-of", "json", str(path)], capture=True)
    j = json.loads(out)
    v = next((s for s in j["streams"] if s["codec_type"] == "video"), {})
    rot = 0
    for sd in v.get("side_data_list", []) or []:
        rot = int(sd.get("rotation", 0) or 0)
    w, h = v.get("width", 0), v.get("height", 0)
    if abs(rot) == 90:
        w, h = h, w
    return {"duration": float(j["format"].get("duration", 0)), "w": w, "h": h,
            "has_audio": any(s["codec_type"] == "audio" for s in j["streams"])}


def ffpath(p: Path | str) -> str:
    """Escape a path for use inside an ffmpeg filter argument."""
    return str(p).replace("\\", "/").replace(":", r"\:").replace("'", r"\'")


def wrap(text: str, limit: int) -> str:
    lines = []
    for para in text.split("\n"):
        cur = ""
        for word in para.split():
            if cur and len(cur) + 1 + len(word) > limit:
                lines.append(cur)
                cur = word
            else:
                cur = f"{cur} {word}".strip()
        lines.append(cur)
    return "\n".join(lines)


def collect_videos(inputs: list[str]) -> list[Path]:
    files: list[Path] = []
    for i in inputs:
        p = Path(i)
        if p.is_dir():
            files += sorted(f for f in p.iterdir() if f.is_file() and (f.suffix.lower() in VIDEO_EXT or not f.suffix))
        elif p.exists():
            files.append(p)
    import hashlib
    seen, uniq = set(), []
    for f in files:
        if not _is_video(f):
            continue
        h = hashlib.md5(f.read_bytes()).hexdigest()
        if h in seen:
            print(f"skip duplicate: {f.name}")
            continue
        seen.add(h)
        uniq.append(f)
    return uniq


def _is_video(p: Path) -> bool:
    try:
        return probe(p)["w"] > 0
    except SystemExit:
        return False


# ---------------------------------------------------------------- graphics (Pillow)
def _pil():
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        raise SystemExit("Pillow is required: pip install pillow")
    return Image, ImageDraw, ImageFont


def make_badge(text: str, out: Path) -> Path:
    Image, ImageDraw, ImageFont = _pil()
    b = STYLE["badge"]
    f = ImageFont.truetype(font("display"), b["size"])
    tw = f.getbbox(text)[2]
    pad_x, h = 28, b["size"] + 30
    img = Image.new("RGBA", (tw + pad_x * 2, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, img.width - 1, h - 1], radius=h // 2, fill=color(b["fill"]))
    d.text((pad_x, h // 2), text, font=f, fill=color(b["text"]), anchor="lm")
    img.save(out)
    return out


def make_endcard(out: Path, episode: str = "") -> Path:
    Image, ImageDraw, ImageFont = _pil()
    img = Image.new("RGB", (W, H), color(STYLE["endcard"]["bg"]))
    d = ImageDraw.Draw(img)
    big = ImageFont.truetype(font("caption"), 78)
    logo = ImageFont.truetype(font("display"), 150)
    small = ImageFont.truetype(font("caption"), 42)
    d.text((W // 2, 880), STYLE["endcard"]["text"], font=big, fill=color("white"), anchor="mm")
    d.text((W // 2, 1120), "EVIE", font=logo, fill=color("evie_pink"), anchor="mm")
    if episode:
        d.text((W // 2, 1240), episode, font=small, fill=color("cream"), anchor="mm")
    img.save(out)
    return out


def make_cover(frame: Path, title: str, badge: str, out: Path) -> Path:
    Image, ImageDraw, ImageFont = _pil()
    img = Image.open(frame).convert("RGB").resize((W, H))
    d = ImageDraw.Draw(img)
    f = ImageFont.truetype(font("display"), 104)
    text = wrap(title, 14)
    # keep title inside the 4:5 grid crop (centre 1080x1350) so Instagram's profile grid shows it
    d.multiline_text((W // 2, H // 2 + 220), text, font=f, fill=color("white"), anchor="mm", align="center",
                     stroke_width=10, stroke_fill=color("ink"), spacing=12)
    if badge:
        bp = make_badge(badge, out.with_suffix(".badge.png"))
        bi = Image.open(bp)
        img.paste(bi, ((W - bi.width) // 2, 330), bi)
        bp.unlink()
    img.save(out, quality=92)
    return out


# ---------------------------------------------------------------- analyze
def _series(cmd: list[str], key: str) -> list[tuple[float, float]]:
    out = run(cmd, capture=True)
    vals, t = [], None
    for line in out.splitlines():
        m = re.search(r"pts_time:([\d.]+)", line)
        if m:
            t = float(m.group(1))
            continue
        if key in line and t is not None:
            try:
                v = float(line.split("=")[1])
            except ValueError:
                v = -120.0  # "-inf" (silence)
            vals.append((t, v))
    return vals


def analyze_one(path: Path, workdir: Path, top: int) -> dict:
    meta = probe(path)
    motion = _series(["ffmpeg", "-v", "error", "-i", str(path), "-an", "-vf",
                      "fps=5,scale=128:-2,format=gray,tblend=all_mode=difference,signalstats,"
                      "metadata=print:key=lavfi.signalstats.YAVG:file=-", "-f", "null", "-"],
                     "lavfi.signalstats.YAVG")
    light = _series(["ffmpeg", "-v", "error", "-i", str(path), "-an", "-vf",
                     "fps=2,scale=128:-2,format=gray,signalstats,"
                     "metadata=print:key=lavfi.signalstats.YAVG:file=-", "-f", "null", "-"],
                    "lavfi.signalstats.YAVG")
    sharp = _series(["ffmpeg", "-v", "error", "-i", str(path), "-an", "-vf",
                     "fps=2,scale=256:-2,format=gray,edgedetect=low=0.08:high=0.2,signalstats,"
                     "metadata=print:key=lavfi.signalstats.YAVG:file=-", "-f", "null", "-"],
                    "lavfi.signalstats.YAVG")
    audio = []
    if meta["has_audio"]:
        audio = _series(["ffmpeg", "-v", "error", "-i", str(path), "-vn", "-af",
                         "aresample=48000,asetnsamples=9600,astats=metadata=1:reset=1,"
                         "ametadata=print:key=lavfi.astats.Overall.Peak_level:file=-", "-f", "null", "-"],
                        "lavfi.astats.Overall.Peak_level")

    dur = meta["duration"]
    nb = max(1, int(dur / 0.5))
    def binned(series, agg=max, default=0.0):
        bins = [[] for _ in range(nb)]
        for t, v in series:
            bins[min(nb - 1, int(t / 0.5))].append(v)
        return [agg(b) if b else default for b in bins]
    mot = binned(motion)
    aud = binned(audio, default=-120.0)
    lum = binned(light, agg=lambda b: sum(b) / len(b), default=100.0)
    shp = binned(sharp, agg=lambda b: sum(b) / len(b), default=0.0)

    def norm(xs):
        lo, hi = min(xs), max(xs)
        return [0.0 if hi - lo < 1e-9 else (x - lo) / (hi - lo) for x in xs]
    nm, na, ns = norm(mot), norm([max(a, -60.0) for a in aud]), norm(shp)
    score = []
    for i in range(nb):
        s = 0.6 * nm[i] + 0.4 * na[i]
        s *= 0.35 + 0.65 * ns[i]   # blurred whip-pans score high on motion but are unusable
        if lum[i] < 25:      # too dark to use
            s *= 0.3
        if i < 1 or i >= nb - 1:   # first/last half-second usually camera handling
            s *= 0.6
        score.append(s)

    # pick non-overlapping 2.5 s windows around the best bins ("action"/"sound" moments)
    taken, moments = set(), []
    for i in sorted(range(nb), key=lambda k: -score[k]):
        if len(moments) >= top or score[i] < 0.25:
            break
        a, b = max(0, i - 2), min(nb, i + 3)
        if any(k in taken for k in range(a, b)):
            continue
        taken.update(range(a, b))
        kind = "sound" if na[i] > nm[i] + 0.2 else "action"
        moments.append({"start": round(a * 0.5, 2), "end": round(min(dur, b * 0.5), 2),
                        "peak": round(i * 0.5 + 0.25, 2), "score": round(score[i], 2), "kind": kind})
    # one calm, well-lit stretch: candidate for Cute Moments / close-ups
    calm = [i for i in range(1, nb - 3) if lum[i] >= 40 and not taken.intersection(range(i, i + 4))]
    if calm:
        i = min(calm, key=lambda k: nm[k] + nm[k + 1] + nm[k + 2] - ns[k])
        moments.append({"start": round(i * 0.5, 2), "end": round(min(dur, (i + 4) * 0.5), 2),
                        "peak": round(i * 0.5 + 1.0, 2), "score": round(1 - nm[i], 2), "kind": "calm"})
    moments.sort(key=lambda m: m["start"])

    # thumbnails for the contact sheet
    thumbs = []
    for k, m in enumerate(moments):
        tp = workdir / f"{path.stem[:12]}_{k}.jpg"
        label = f"{m['start']:.1f}-{m['end']:.1f}s  {m['kind']}"
        lf = workdir / f"{path.stem[:12]}_{k}.txt"
        lf.write_text(label, encoding="utf-8")
        run(["ffmpeg", "-v", "error", "-y", "-ss", str(m["peak"]), "-i", str(path), "-frames:v", "1", "-vf",
             f"scale=240:426:force_original_aspect_ratio=decrease,pad=240:426:(ow-iw)/2:(oh-ih)/2,"
             f"drawtext=fontfile={ffpath(font('caption'))}:textfile={ffpath(lf)}:fontsize=18:fontcolor=white:"
             f"box=1:boxcolor=black@0.7:boxborderw=6:x=6:y=h-30", str(tp)])
        lf.unlink()
        thumbs.append(tp)
    return {"file": str(path), "duration": round(dur, 2), "w": meta["w"], "h": meta["h"],
            "has_audio": meta["has_audio"], "low_res": meta["w"] < 720,
            "sharpness": round(sum(shp) / len(shp), 1),
            "moments": moments, "_thumbs": [str(t) for t in thumbs]}


def cmd_analyze(args):
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="evie_an_"))
    vids = collect_videos(args.inputs)
    if not vids:
        raise SystemExit("no videos found")
    results = []
    for v in vids:
        print(f"analyze {v.name} ...", flush=True)
        results.append(analyze_one(v, tmp, args.top))

    # contact sheet: one row per clip
    Image, ImageDraw, ImageFont = _pil()
    cols = max(len(r["_thumbs"]) for r in results)
    lab = ImageFont.truetype(font("caption"), 20)
    sheet = Image.new("RGB", (240 * cols + 10, (426 + 36) * len(results) + 10), color("ink"))
    d = ImageDraw.Draw(sheet)
    for row, r in enumerate(results):
        y = 10 + row * (426 + 36)
        res = f"{r['w']}x{r['h']}" + ("  LOW-RES" if r["low_res"] else "")
        d.text((10, y), f"#{row + 1}  {Path(r['file']).name[:40]}  {r['duration']}s  {res}", font=lab, fill=color("evie_pink"))
        for c, t in enumerate(r["_thumbs"]):
            sheet.paste(Image.open(t), (5 + c * 240, y + 30))
    sheet_path = out / "moments_sheet.jpg"
    sheet.save(sheet_path, quality=85)

    for r in results:
        r.pop("_thumbs")
    (out / "moments.json").write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")

    # draft plan: strongest moment first (hook), the rest in story order, loop back at the end
    allm = [(m, i) for i, r in enumerate(results) for m in r["moments"] if m["kind"] != "calm"]
    allm.sort(key=lambda x: -x[0]["score"])
    pick = allm[: args.plan_shots]
    if pick:
        hook, rest = pick[0], sorted(pick[1:], key=lambda x: (x[1], x[0]["start"]))
        srcs = {f"v{i + 1}": os.path.relpath(results[i]["file"], out) for i in sorted({p[1] for p in pick})}
        def seg(m, i, text):
            return {"src": f"v{i + 1}", "ss": m["start"], "dur": round(m["end"] - m["start"], 2), "text": text}
        plan = {
            "id": "draft", "rubric": "funny", "episode": "", "title": "TODO: название для обложки",
            "hooks": ["TODO хук 1", "TODO хук 2", "TODO хук 3"],
            "sources": srcs,
            "segments": [dict(seg(*hook, "TODO: хук на экране"), punch=0.15)]
                        + [seg(m, i, "TODO") for m, i in rest],
            "endcard": True,
            "publish": {"tiktok_caption": "TODO", "instagram_caption": "TODO",
                        "hashtags": ["#эйви", "#щенок", "#собакаикот"], "cta": "TODO",
                        "music_mood": "TODO"},
            "_note": "Draft from motion/audio peaks only. The script decides the story: re-order, trim and write captions.",
        }
        (out / "draft_plan.json").write_text(json.dumps(plan, ensure_ascii=False, indent=1), encoding="utf-8")

    lines = ["# Анализ исходников", "",
             "Оценка по движению в кадре и громкости звука. Это эвристика: она находит, где что-то происходит, "
             "но не понимает, смешно ли это. Окончательный выбор кадров делает сценарий.", "",
             "| # | Файл | Длина | Качество | Моменты (с, тип) |", "|---|---|---|---|---|"]
    for n, r in enumerate(results, 1):
        ms = ", ".join(f"{m['start']:.1f}–{m['end']:.1f} {m['kind']}" for m in r["moments"])
        q = f"{r['w']}x{r['h']}" + (" ⚠ низкое" if r["low_res"] else "")
        lines.append(f"| {n} | {Path(r['file']).name} | {r['duration']} с | {q} | {ms} |")
    lines += ["", "Типы: action = резкое движение, sound = звуковой пик (лай, зевок, удар), "
              "calm = спокойный светлый кадр (крупный план, Cute Moments).", "",
              "Картинка: moments_sheet.jpg. Черновой план: draft_plan.json."]
    (out / "moments.md").write_text("\n".join(lines), encoding="utf-8")
    print(f"done: {out}/moments.md, moments.json, moments_sheet.jpg" + (", draft_plan.json" if pick else ""))


# ---------------------------------------------------------------- render
def render_segment(sg: dict, src: Path, has_audio: bool, out: Path, tmp: Path, idx: int):
    c = STYLE["caption"]
    ss, dur = float(sg["ss"]), float(sg["dur"])
    sp, zoom, punch = float(sg.get("speed", 1.0)), float(sg.get("zoom", 0.0)), float(sg.get("punch", 0.0))
    frz, vol, br = float(sg.get("freeze", 0)), float(sg.get("vol", 1.0)), float(sg.get("bright", 0.0))
    cx, cy = float(sg.get("cx", 0.5)), float(sg.get("cy", 0.5))
    outdur = dur / sp + frz
    text = sg.get("text", "")
    voice = c["voices"][sg.get("voice", "main")]
    z = f"(1+{zoom}*t/{outdur:.3f}+{punch}*min(t/0.2\\,1))"
    v = (f"[0:v]setpts=(PTS-STARTPTS)/{sp},fps={FPS}"
         + (f",tpad=stop_mode=clone:stop_duration={frz}" if frz else "")
         + f",scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos"
         + f",scale=w='trunc(iw*{z}/2)*2':h=-2:eval=frame:flags=lanczos"
         + f",crop={W}:{H}:(iw-{W})*{cx}:(ih-{H})*{cy},setsar=1"
         + f",unsharp=5:5:0.5,eq=brightness={br}:saturation=1.06,format=yuv420p")
    if text:
        tf = tmp / f"cap{idx:02d}.txt"
        tf.write_text(wrap(text, c["max_chars_per_line"]), encoding="utf-8")
        v += (f",drawtext=fontfile={ffpath(font('caption'))}:textfile={ffpath(tf)}:fontsize={c['size']}"
              f":fontcolor={color(voice['fill'])}:borderw={c['border']}:bordercolor={color(voice['border'])}"
              f":line_spacing={c['line_spacing']}:text_align=C:x=(w-text_w)/2:y={sg.get('ty', c['y'])}")
    v += "[v]"
    if has_audio:
        at = "" if sp == 1 else f",atempo={sp}"
        a = (f"[0:a]asetpts=PTS-STARTPTS{at},volume={vol},aresample=48000,aformat=channel_layouts=stereo"
             + f",apad=whole_dur={outdur:.3f}[a]")
        ain: list[str] = []
    else:
        a = f"[1:a]atrim=0:{outdur:.3f}[a]"
        ain = ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]
    run(["ffmpeg", "-v", "error", "-y", "-ss", str(ss), "-t", str(dur), "-i", str(src)] + ain
        + ["-filter_complex", v + ";" + a, "-map", "[v]", "-map", "[a]", "-t", f"{outdur:.3f}",
           "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-r", str(FPS),
           "-c:a", "aac", "-b:a", "192k", "-ar", "48000", str(out)])


def load_plan(path: str) -> tuple[dict, Path]:
    p = Path(path).resolve()
    return json.loads(p.read_text(encoding="utf-8")), p.parent


def cmd_render(args):
    plan, base = load_plan(args.plan)
    out = Path(args.out) / plan["id"]
    out.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="evie_r_"))
    srcs = {k: (base / v).resolve() for k, v in plan["sources"].items()}
    for k, p in srcs.items():
        if not p.exists():
            raise SystemExit(f"source {k} not found: {p}")
    info = {k: probe(p) for k, p in srcs.items()}
    parts = []
    for i, sg in enumerate(plan["segments"]):
        o = tmp / f"s{i:02d}.mp4"
        render_segment(sg, srcs[sg["src"]], info[sg["src"]]["has_audio"], o, tmp, i)
        parts.append(o)
        print(f"segment {i + 1}/{len(plan['segments'])}", flush=True)
    if plan.get("endcard", True):
        card = make_endcard(tmp / "endcard.png", plan.get("episode", ""))
        o = tmp / "send.mp4"
        d = STYLE["endcard"]["duration"]
        run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-t", str(d), "-i", str(card), "-f", "lavfi",
             "-t", str(d), "-i", "anullsrc=r=48000:cl=stereo", "-vf", f"fps={FPS},format=yuv420p",
             "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-c:a", "aac", "-b:a", "192k",
             "-shortest", str(o)])
        parts.append(o)
    if plan.get("loop_tail"):
        # a short re-cut of the first shot after the end card makes the video flow back into its start
        lt = dict(plan["segments"][0], dur=min(0.6, float(plan["segments"][0]["dur"])), text="", punch=0)
        o = tmp / "tail.mp4"
        render_segment(lt, srcs[lt["src"]], info[lt["src"]]["has_audio"], o, tmp, 99)
        parts.append(o)
    (tmp / "list.txt").write_text("\n".join(f"file '{p}'" for p in parts))
    joined = tmp / "joined.mp4"
    run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(tmp / "list.txt"), "-c", "copy", str(joined)])

    # series badge across the whole video + loudness normalisation
    badge_txt = STYLE["rubrics"].get(plan.get("rubric", ""), plan.get("rubric", "").upper())
    if plan.get("episode"):
        badge_txt += f"  {plan['episode']}"
    final = out / f"{plan['id']}.mp4"
    ln = STYLE["loudness"]
    af = f"loudnorm=I={ln['I']}:TP={ln['TP']}:LRA={ln['LRA']}"
    total = sum(probe(p)["duration"] for p in parts)
    if badge_txt and plan.get("badge", True):
        badge = make_badge(badge_txt, tmp / "badge.png")
        # hidden on the end card, which carries the logo itself
        end_at = total - (STYLE["endcard"]["duration"] if plan.get("endcard", True) else 0) \
            - (min(0.6, float(plan["segments"][0]["dur"])) if plan.get("loop_tail") else 0)
        vf = f"[0:v][1:v]overlay=x=(W-w)/2:y={STYLE['badge']['y']}:enable='lt(t,{end_at:.2f})'[v]"
        run(["ffmpeg", "-v", "error", "-y", "-i", str(joined), "-i", str(badge), "-filter_complex", vf,
             "-map", "[v]", "-map", "0:a", "-af", af, "-c:v", "libx264", "-preset", "medium", "-crf", "18",
             "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(final)])
    else:
        run(["ffmpeg", "-v", "error", "-y", "-i", str(joined), "-af", af, "-c:v", "copy", "-c:a", "aac",
             "-b:a", "192k", "-movflags", "+faststart", str(final)])

    # cover: a clean frame (no caption) from the hook shot, or plan["cover"] = {"src": .., "t": ..}
    cv = plan.get("cover") or {"src": plan["segments"][0]["src"],
                               "t": float(plan["segments"][0]["ss"]) + min(0.5, float(plan["segments"][0]["dur"]) / 2)}
    fr = tmp / "cover_frame.jpg"
    run(["ffmpeg", "-v", "error", "-y", "-ss", str(cv["t"]), "-i", str(srcs[cv["src"]]), "-frames:v", "1", "-vf",
         f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},unsharp=5:5:0.5", str(fr)])
    make_cover(fr, plan.get("title", ""), badge_txt, out / f"{plan['id']}_cover.jpg")
    write_publish(plan, out, total)
    print(f"done: {final} ({total:.1f}s)")


# ---------------------------------------------------------------- publish texts
def write_publish(plan: dict, out: Path, total: float | None = None):
    p = plan.get("publish", {})
    tags = p.get("hashtags", [])
    tt_tags = " ".join(tags[:5])
    ig_tags = " ".join(tags[:5])
    hooks = plan.get("hooks", [])
    md = [f"# {plan.get('title', plan['id'])}", ""]
    if total:
        md += [f"Файл: {plan['id']}.mp4 · {total:.1f} с · 1080x1920 · обложка {plan['id']}_cover.jpg", ""]
    if hooks:
        md += ["**Хуки (на экране в первые 1.5 с):**"] + [f"{i}. {h}" for i, h in enumerate(hooks, 1)] + [""]
    md += ["## TikTok", "", p.get("tiktok_caption", ""), "", tt_tags, "",
           f"Звук: {p.get('music_mood', 'трек из библиотеки TikTok')}. Громкость музыки 20–30%, оригинал 100%.",
           "Обложка: выбрать кадр или загрузить файл обложки.", "",
           "## Instagram Reels", "", p.get("instagram_caption", ""), "", p.get("cta", ""), "", ig_tags, "",
           "Звук: трек из аудиобиблиотеки Instagram, та же громкость. Обложку загрузить отдельно "
           "(в сетке профиля обрежется до 4:5, заголовок стоит в безопасной зоне).", "",
           "## Через 48 часов", "Внести в таблицу статистики: просмотры, средний просмотр (с), % досмотра, "
           "удержание на 3-й с, лайки, комментарии, репосты, сохранения, новые подписчики."]
    (out / f"{plan['id']}_publish.md").write_text("\n".join(md), encoding="utf-8")


def cmd_publish(args):
    plan, _ = load_plan(args.plan)
    out = Path(args.out) / plan["id"]
    out.mkdir(parents=True, exist_ok=True)
    write_publish(plan, out)
    print(f"done: {out}/{plan['id']}_publish.md")


# ---------------------------------------------------------------- stats report
NUM = ["length_s", "views", "avg_watch_s", "completion_pct", "retention_3s_pct",
       "likes", "comments", "shares", "saves", "follows"]


def _f(x):
    try:
        return float(str(x).replace(",", ".").replace(" ", ""))
    except ValueError:
        return None


def cmd_report(args):
    rows = list(csv.DictReader(open(args.csv, encoding="utf-8")))
    rows = [r for r in rows if r.get("video_id")]
    for r in rows:
        for k in NUM:
            r[k] = _f(r.get(k, ""))
        d = dt.date.fromisoformat(r["date"])
        y, w, _ = d.isocalendar()
        r["week"] = f"{y}-W{w:02d}"
    weeks = sorted({r["week"] for r in rows})
    if not weeks:
        raise SystemExit("no rows")
    week = args.week or weeks[-1]
    cur = [r for r in rows if r["week"] == week]
    prev_weeks = [w for w in weeks if w < week]
    prev = [r for r in rows if prev_weeks and r["week"] == prev_weeks[-1]]

    def per1k(r, k):
        return (r[k] or 0) / r["views"] * 1000 if r["views"] else 0

    def avg(rs, k):
        xs = [r[k] for r in rs if r[k] is not None]
        return sum(xs) / len(xs) if xs else None

    L = [f"# Отчёт за неделю {week}", "",
         f"Публикаций: {len(cur)} (TikTok {sum(r['platform'] == 'tiktok' for r in cur)}, "
         f"Instagram {sum(r['platform'] == 'instagram' for r in cur)})", "",
         "| Видео | Площадка | Рубрика | Просмотры | Досмотр % | Удерж. 3с % | Репосты/1k | Сохр./1k | Подписки/1k |",
         "|---|---|---|---|---|---|---|---|---|"]
    for r in sorted(cur, key=lambda r: -(r["views"] or 0)):
        L.append(f"| {r['video_id']} | {r['platform']} | {r['rubric']} | {int(r['views'] or 0)} | "
                 f"{r['completion_pct'] if r['completion_pct'] is not None else '—'} | "
                 f"{r['retention_3s_pct'] if r['retention_3s_pct'] is not None else '—'} | "
                 f"{per1k(r, 'shares'):.1f} | {per1k(r, 'saves'):.1f} | {per1k(r, 'follows'):.1f} |")
    tot = lambda rs, k: sum(r[k] or 0 for r in rs)
    L += ["", "## Итоги", f"- Просмотры: {int(tot(cur, 'views'))}"
          + (f" (прошлая неделя {int(tot(prev, 'views'))})" if prev else ""),
          f"- Новые подписчики: {int(tot(cur, 'follows'))}" + (f" (прошлая {int(tot(prev, 'follows'))})" if prev else "")]

    rub = {}
    for r in rows:
        rub.setdefault(r["rubric"], []).append(r)
    L += ["", "## Рубрики (все недели)", "", "| Рубрика | Роликов | Ср. досмотр % | Ср. репосты/1k | Ср. подписки/1k |", "|---|---|---|---|---|"]
    rank = []
    for k, rs in rub.items():
        sh = sum(per1k(r, "shares") for r in rs) / len(rs)
        fo = sum(per1k(r, "follows") for r in rs) / len(rs)
        cp = avg(rs, "completion_pct")
        rank.append((sh + fo, k))
        L.append(f"| {k} | {len(rs)} | {cp:.0f} |" if cp is not None else f"| {k} | {len(rs)} | — |")
        L[-1] += f" {sh:.1f} | {fo:.1f} |"

    best_hooks = sorted([r for r in rows if r["completion_pct"] is not None and r.get("hook")],
                        key=lambda r: -(r["completion_pct"] + per1k(r, "shares")))
    seen_ids: set = set()
    best_hooks = [r for r in best_hooks if not (r["video_id"] in seen_ids or seen_ids.add(r["video_id"]))][:3]
    if best_hooks:
        L += ["", "## Лучшие хуки (досмотр + репосты, все недели)"]
        L += [f"- «{r['hook']}» — {r['video_id']}, {r['rubric']}, досмотр {r['completion_pct']:.0f}%" for r in best_hooks]
        L += ["", "Новые сценарии строить от этих хуков: тот же приём, другая ситуация."]

    L += ["", "## Что это значит (правила, не прогноз)"]
    for r in cur:
        msgs = []
        if r["retention_3s_pct"] is not None and r["retention_3s_pct"] < 60:
            msgs.append("удержание на 3-й секунде ниже 60%: слабый хук, начать с более сильного кадра")
        if r["completion_pct"] is not None and r["completion_pct"] < 30:
            msgs.append("досмотр ниже 30%: ролик длинный или провисает середина, резать до 10–15 с")
        if r["views"] and per1k(r, "shares") >= 10:
            msgs.append("много репостов: формат стоит повторить в ближайшую неделю")
        if msgs:
            L.append(f"- **{r['video_id']} ({r['platform']})**: " + "; ".join(msgs))
    if len(rank) > 1:
        best = max(rank)[1]
        L.append(f"- Лучшая рубрика по репостам+подпискам: **{best}**. На следующей неделе дать ей 2 слота.")
    if sum(len(v) for v in rub.values()) < 10:
        L.append("- Данных меньше 10 публикаций: выводы предварительные, один вирусный ролик искажает средние.")
    L += ["", "Пороги 60% / 30% / 10 репостов на 1000 — рабочие ориентиры, а не нормы площадок. "
          "Через месяц их стоит заменить медианами своего аккаунта."]
    text = "\n".join(L)
    if args.out:
        Path(args.out).write_text(text, encoding="utf-8")
        print(f"done: {args.out}")
    else:
        print(text)


# ---------------------------------------------------------------- brand kit preview
def cmd_brandkit(args):
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    make_endcard(out / "endcard.png", "серия #1")
    for k, t in STYLE["rubrics"].items():
        make_badge(t, out / f"badge_{k}.png")
    Image, ImageDraw, ImageFont = _pil()
    img = Image.new("RGB", (1600, 1000), color("cream"))
    d = ImageDraw.Draw(img)
    disp = ImageFont.truetype(font("display"), 96)
    cap = ImageFont.truetype(font("caption"), 56)
    sm = ImageFont.truetype(font("caption"), 26)
    d.text((60, 50), "EVIE", font=disp, fill=color("evie_pink"))
    d.text((360, 90), "style sheet", font=sm, fill=color("ink"))
    for i, (k, v) in enumerate(STYLE["palette"].items()):
        x = 60 + i * 300
        d.rounded_rectangle([x, 200, x + 260, 330], 24, fill=v, outline=color("ink"), width=2)
        d.text((x, 345), f"{k}  {v}", font=sm, fill=color("ink"))
    y = 430
    d.rectangle([60, y, 1540, y + 300], fill="#6b6b6b")
    vo = STYLE["caption"]["voices"]
    samples = [("У неё претензии", "main"), ("Кот: не моя работа", "cat"), ("Я? Ничего не делала", "evie")]
    for i, (t, v) in enumerate(samples):
        d.text((800, y + 60 + i * 90), t, font=cap, anchor="mm", fill=color(vo[v]["fill"]),
               stroke_width=6, stroke_fill=color(vo[v]["border"]))
    x = 60
    for k in STYLE["rubrics"]:
        b = Image.open(out / f"badge_{k}.png")
        if x + b.width > 1540:
            break
        img.paste(b, (x, 780), b)
        x += b.width + 16
    d.text((60, 900), "Шрифты: Inter Black (логотип, обложки, плашки) · Inter ExtraBold (субтитры). "
           "Субтитры: белый, обводка 8 px.", font=sm, fill=color("ink"))
    img.save(out / "style_sheet.png")
    print(f"done: {out}")


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("analyze", help="find the best moments in raw clips")
    a.add_argument("inputs", nargs="+")
    a.add_argument("--out", default="work/analysis")
    a.add_argument("--top", type=int, default=3, help="moments per clip")
    a.add_argument("--plan-shots", type=int, default=7, help="shots in the draft plan")
    r = sub.add_parser("render", help="render a plan to a branded 9:16 video + cover + publish texts")
    r.add_argument("plan")
    r.add_argument("--out", default="work/renders")
    p = sub.add_parser("publish", help="only write TikTok/Instagram texts for a plan")
    p.add_argument("plan")
    p.add_argument("--out", default="work/renders")
    s = sub.add_parser("report", help="weekly stats report from the CSV")
    s.add_argument("csv")
    s.add_argument("--week")
    s.add_argument("--out")
    b = sub.add_parser("brandkit", help="regenerate badges, end card and style sheet")
    b.add_argument("--out", default="work/brandkit")
    args = ap.parse_args()
    {"analyze": cmd_analyze, "render": cmd_render, "publish": cmd_publish,
     "report": cmd_report, "brandkit": cmd_brandkit}[args.cmd](args)


if __name__ == "__main__":
    main()
