#!/usr/bin/env python3
"""Generate the sample WebVTT subtitles and demo dub audio beds.

Usage:  python3 scripts/generate-assets.py   (requires ffmpeg for the audio part)

Subtitles: a set of generic cinematic lines in 5 languages, cycled across
20 minutes so they show up on any of the demo streams.
Audio: short, looping, synthesized beds (one distinct motif per language) so
switching dub tracks is clearly audible. Replace them with real dubbed audio.
"""
import os
import shutil
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

LINES = {
    "en": [
        "[Soft music playing]",
        "Where are we?",
        "Somewhere the map stops.",
        "We don't have much time.",
        "Then we make the time we have count.",
        "Do you hear that?",
        "It's coming from the other side.",
        "Stay close to me.",
        "I've waited my whole life for this moment.",
        "Whatever happens, don't look back.",
        "[Thunder rumbles in the distance]",
        "Is this the end?",
        "No. This is where it begins.",
        "Trust me.",
        "Let's go home.",
    ],
    "es": [
        "[Suena música suave]",
        "¿Dónde estamos?",
        "En algún lugar donde termina el mapa.",
        "No tenemos mucho tiempo.",
        "Entonces hagamos que cuente.",
        "¿Oyes eso?",
        "Viene del otro lado.",
        "Quédate cerca de mí.",
        "He esperado toda mi vida este momento.",
        "Pase lo que pase, no mires atrás.",
        "[Truenos a lo lejos]",
        "¿Es este el final?",
        "No. Aquí es donde empieza.",
        "Confía en mí.",
        "Volvamos a casa.",
    ],
    "hi": [
        "[धीमा संगीत बज रहा है]",
        "हम कहाँ हैं?",
        "कहीं वहाँ, जहाँ नक़्शा ख़त्म होता है।",
        "हमारे पास ज़्यादा समय नहीं है।",
        "तो जो समय है, उसे क़ीमती बनाते हैं।",
        "क्या तुमने वो सुना?",
        "आवाज़ दूसरी तरफ़ से आ रही है।",
        "मेरे पास रहो।",
        "मैंने इस पल का पूरी ज़िंदगी इंतज़ार किया है।",
        "कुछ भी हो जाए, पीछे मत देखना।",
        "[दूर बादल गरज रहे हैं]",
        "क्या यही अंत है?",
        "नहीं। यहीं से शुरुआत होती है।",
        "मुझ पर भरोसा रखो।",
        "चलो घर चलते हैं।",
    ],
    "bn": [
        "[মৃদু সঙ্গীত বাজছে]",
        "আমরা কোথায়?",
        "যেখানে মানচিত্র শেষ হয়ে যায়।",
        "আমাদের হাতে বেশি সময় নেই।",
        "তাহলে যেটুকু আছে, সেটাই কাজে লাগাই।",
        "তুমি কি ওটা শুনতে পাচ্ছ?",
        "শব্দটা অন্য দিক থেকে আসছে।",
        "আমার কাছাকাছি থাকো।",
        "এই মুহূর্তের জন্য আমি সারাজীবন অপেক্ষা করেছি।",
        "যা-ই ঘটুক, পেছনে তাকিও না।",
        "[দূরে মেঘ গর্জন করছে]",
        "এটাই কি শেষ?",
        "না। এখান থেকেই শুরু।",
        "আমাকে বিশ্বাস করো।",
        "চলো বাড়ি ফিরি।",
    ],
    "ar": [
        "[موسيقى هادئة]",
        "أين نحن؟",
        "في مكانٍ ما حيث تنتهي الخريطة.",
        "ليس لدينا الكثير من الوقت.",
        "إذن لنجعل كل لحظة تستحق.",
        "هل تسمع ذلك؟",
        "إنه قادم من الجهة الأخرى.",
        "ابقَ قريبًا مني.",
        "انتظرت هذه اللحظة طوال حياتي.",
        "مهما حدث، لا تنظر إلى الوراء.",
        "[رعد يدوّي من بعيد]",
        "هل هذه هي النهاية؟",
        "لا. من هنا تبدأ الحكاية.",
        "ثق بي.",
        "لنعد إلى البيت.",
    ],
}

TOTAL_SECONDS = 20 * 60
SHOW, GAP = 4.0, 2.0


def ts(t: float) -> str:
    h, rem = divmod(t, 3600)
    m, s = divmod(rem, 60)
    return f"{int(h):02d}:{int(m):02d}:{s:06.3f}"


def write_subtitles() -> None:
    out_dir = os.path.join(ROOT, "public", "subtitles")
    os.makedirs(out_dir, exist_ok=True)
    for lang, lines in LINES.items():
        cues = ["WEBVTT", f"Language: {lang}", ""]
        t, i, n = 1.0, 0, 1
        while t + SHOW < TOTAL_SECONDS:
            cues += [str(n), f"{ts(t)} --> {ts(t + SHOW)}", lines[i % len(lines)], ""]
            t += SHOW + GAP
            i += 1
            n += 1
        with open(os.path.join(out_dir, f"{lang}.vtt"), "w", encoding="utf-8") as f:
            f.write("\n".join(cues))
        print(f"wrote public/subtitles/{lang}.vtt ({n - 1} cues)")


# One motif per dub language: (pad chord Hz, chime Hz, chime period s)
AUDIO = {
    "hi": ([146.83, 220.00, 293.66], 587.33, 3),
    "es": ([196.00, 246.94, 293.66], 783.99, 2),
    "bn": ([130.81, 164.81, 196.00], 523.25, 4),
    "ja": ([174.61, 220.00, 261.63], 698.46, 2.5),
}


def write_audio() -> None:
    if not shutil.which("ffmpeg"):
        print("ffmpeg not found; skipping audio generation")
        return
    out_dir = os.path.join(ROOT, "public", "audio")
    os.makedirs(out_dir, exist_ok=True)
    for lang, (chord, chime, period) in AUDIO.items():
        pad = "+".join(f"0.10*sin(2*PI*{f}*t)" for f in chord)
        tremolo = "(0.75+0.25*sin(2*PI*0.25*t))"
        bell = f"0.22*sin(2*PI*{chime}*t)*exp(-6*mod(t\\,{period}))"
        expr = f"({pad})*{tremolo}+{bell}"
        path = os.path.join(out_dir, f"dub-{lang}.mp3")
        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-f", "lavfi", "-i", f"aevalsrc={expr}:s=22050:d=60",
                "-ac", "1", "-b:a", "40k", path,
            ],
            check=True,
        )
        print(f"wrote public/audio/dub-{lang}.mp3")


if __name__ == "__main__":
    write_subtitles()
    write_audio()
