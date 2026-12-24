"""The click track must run at the song's tempo.

  python tools/pack/test_click_check.py
"""
from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build import bounce_is_stale
from click_check import SR, check


def click(bpm: float, seconds: float = 60, start: float = 1.3) -> np.ndarray:
    y = np.zeros(int(SR * seconds), np.float32)
    tick = np.sin(2 * np.pi * 1000 * np.arange(int(SR * 0.03)) / SR) * np.linspace(1, 0, int(SR * 0.03))
    t, beat = start, 0
    while t < seconds - 0.1:
        i = int(t * SR)
        y[i:i + len(tick)] += tick * (1.0 if beat % 4 == 0 else 0.6)
        t, beat = t + 60.0 / bpm, beat + 1
    return y


class ClickCheck(unittest.TestCase):
    def test_a_click_at_the_songs_tempo_passes(self):
        for bpm in (56, 70, 101, 129, 160, 199):
            self.assertIsNone(check(bpm, click(bpm)), bpm)

    def test_a_click_left_over_from_another_tempo_fails(self):
        # the tempos of packs that shipped wrong: song.json, click
        for bpm, made_at in ((112, 78), (99, 64), (99, 160), (129, 160), (81, 129), (152, 160), (199, 160), (76, 160)):
            self.assertIn("bpm", check(bpm, click(made_at)) or "", (bpm, made_at))

    def test_silence_fails(self):
        self.assertIsNotNone(check(100, np.zeros(SR * 30, np.float32)))


class BounceCache(unittest.TestCase):
    def test_a_new_tempo_or_recording_makes_the_click_again(self):
        with tempfile.TemporaryDirectory() as d:
            master, bounce, stamp = (Path(d) / n for n in ("song.mp3", "song_bounce.m4a", "song_bounce.bpm"))
            master.touch()
            self.assertTrue(bounce_is_stale(bounce, stamp, master, 112))
            bounce.touch()
            self.assertTrue(bounce_is_stale(bounce, stamp, master, 112), "a click cached before tempos were recorded")
            stamp.write_text("112\n", encoding="utf-8")
            self.assertFalse(bounce_is_stale(bounce, stamp, master, 112.0))
            self.assertTrue(bounce_is_stale(bounce, stamp, master, 78))
            os.utime(bounce, (1, 1))
            self.assertTrue(bounce_is_stale(bounce, stamp, master, 112))


if __name__ == "__main__":
    unittest.main()
