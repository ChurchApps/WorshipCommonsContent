"""Does a click track run at the song's tempo?

  python click_check.py <bpm> <click audio>

build.py runs this on every pack before zipping it. A click at the wrong tempo is worse than no click: the band
finds out on Sunday.
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import numpy as np

SR = 11025
HOP = 55  # ~5 ms
FPS = SR / HOP


def decode(src: Path) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def onsets(y: np.ndarray) -> np.ndarray:
    """Rise in level per frame, zero-mean: a row of spikes where something is struck."""
    n = len(y) // HOP
    level = np.log1p(1000 * np.sqrt(np.mean(y[: n * HOP].reshape(n, HOP) ** 2, axis=1)))
    rise = np.maximum(0, np.diff(level, prepend=level[:1]))
    rise = np.convolve(rise, np.hanning(9), "same")  # ~25 ms: a player is never exact
    return rise - rise.mean()


def pulse(on: np.ndarray, bpm: float) -> float:
    """How strongly the onsets repeat every beat at this tempo, 0 to 1, over spans of 4 to 16 beats."""
    power = float(np.dot(on, on))
    if power <= 0:
        return 0.0
    score = []
    for beats in (4, 8, 12, 16):
        lag = int(round(beats * 60.0 / bpm * FPS))
        if lag >= len(on) - 1:
            return 0.0
        score.append(float(np.dot(on[:-lag], on[lag:])) / power * len(on) / (len(on) - lag))
    return max(0.0, float(np.mean(score)))


def best_tempo(on: np.ndarray) -> tuple[float, float]:
    grid = np.arange(50.0, 221.0, 0.25)
    scores = [pulse(on, b) for b in grid]
    i = int(np.argmax(scores))
    return float(grid[i]), scores[i]


def check(bpm: float, click: np.ndarray) -> str | None:
    """None when the click fits, else what is wrong."""
    on = onsets(click)
    found, strength = best_tempo(on)
    if strength <= 0:
        return "the click track is silent"
    if pulse(on, bpm) < 0.7 * strength:
        return f"the click track runs at about {found:g} bpm, song.json says {bpm:g}"
    return None


def main() -> int:
    bpm, click = sys.argv[1:]
    problem = check(float(bpm), decode(Path(click)))
    print(problem or "ok")
    return 1 if problem else 0


if __name__ == "__main__":
    raise SystemExit(main())
