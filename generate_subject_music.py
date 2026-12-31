import math
import wave
import struct
from pathlib import Path

RATE = 22050
ASSETS = Path("MODULES/feedback_reward/assets")
ASSETS.mkdir(parents=True, exist_ok=True)

def frequency(note):
    return 440 * 2 ** ((note - 69) / 12)

def generate(filename, melody, chords, beat, style):
    frames = bytearray()
    duration = len(melody) * beat

    for i in range(int(RATE * duration)):
        t = i / RATE
        index = min(int(t / beat), len(melody) - 1)
        note = melody[index]
        nt = t % beat

        lead = 0

        if note:
            f = frequency(note)
            attack = min(1, nt / 0.035)
            release = min(1, max(0, (beat - nt) / 0.08))

            if style == "piano":
                tone = (
                    math.sin(2 * math.pi * f * nt)
                    + 0.25 * math.sin(4 * math.pi * f * nt)
                    + 0.08 * math.sin(6 * math.pi * f * nt)
                )
                decay = math.exp(-2.5 * nt)

            elif style == "pluck":
                tone = (
                    math.sin(2 * math.pi * f * nt)
                    + 0.30 * math.sin(4 * math.pi * f * nt)
                    + 0.12 * math.sin(6 * math.pi * f * nt)
                )
                decay = math.exp(-7 * nt)

            else:
                tone = (
                    math.sin(2 * math.pi * f * nt)
                    + 0.12 * math.sin(2 * math.pi * f * 2.01 * nt)
                )
                decay = math.exp(-3.5 * nt)

            lead = tone * attack * decay * release

        chord = chords[(index // 8) % len(chords)]
        ct = t % (beat * 8)

        harmony = sum(
            math.sin(2 * math.pi * frequency(n) * t)
            for n in chord[1:]
        ) / 3

        harmony *= math.sin(
            math.pi * ct / (beat * 8)
        ) ** 2

        bt = t % (beat * 2)

        bass = math.sin(
            2 * math.pi * frequency(chord[0]) * bt
        )

        bass *= math.sin(
            math.pi * bt / (beat * 2)
        ) ** 2

        sample = (
            0.27 * lead
            + 0.10 * harmony
            + 0.08 * bass
        )

        fade = min(1, t / 0.1, (duration - t) / 0.1)
        sample *= fade
        sample = max(-1, min(1, sample))

        frames.extend(
            struct.pack("<h", int(sample * 32767))
        )

    with wave.open(str(ASSETS / filename), "wb") as audio:
        audio.setnchannels(1)
        audio.setsampwidth(2)
        audio.setframerate(RATE)
        audio.writeframes(frames)

    print(f"Created {filename}: {duration:.1f} seconds")


# LANGUAGE - gentle piano melody

generate(
    "language.wav",
    [
        67, 71, 74, 71, 69, 67, 64, 0,
        64, 67, 72, 67, 69, 67, 62, 0,
        67, 69, 71, 74, 76, 74, 71, 0,
        69, 67, 64, 67, 62, 64, 67, 0,
        71, 74, 76, 74, 71, 69, 67, 0,
        64, 67, 69, 72, 69, 67, 64, 0,
        62, 67, 71, 69, 67, 64, 62, 0,
        64, 67, 71, 69, 67, 64, 67, 0
    ],
    [
        [43, 55, 59, 62],
        [48, 55, 60, 64],
        [43, 55, 59, 62],
        [50, 57, 62, 66]
    ],
    0.55,
    "piano"
)


# MATCHING - playful plucked melody

generate(
    "matching.wav",
    [
        72, 76, 0, 79, 76, 72, 74, 0,
        77, 81, 0, 77, 76, 74, 72, 0,
        79, 76, 79, 81, 79, 76, 74, 0,
        72, 74, 76, 79, 76, 74, 72, 0,
        76, 79, 0, 84, 79, 76, 74, 0,
        77, 81, 79, 77, 76, 74, 72, 0,
        74, 76, 79, 76, 74, 72, 74, 0,
        72, 76, 79, 76, 74, 76, 72, 0
    ],
    [
        [48, 60, 64, 67],
        [53, 60, 65, 69],
        [55, 62, 67, 71],
        [48, 60, 64, 67]
    ],
    0.42,
    "pluck"
)


# SHAPES AND COLOURS - magical melody

generate(
    "shapes.wav",
    [
        74, 78, 81, 0, 78, 76, 74, 0,
        76, 79, 83, 0, 79, 76, 74, 0,
        78, 81, 86, 81, 78, 76, 74, 0,
        76, 79, 81, 79, 76, 74, 71, 0,
        74, 76, 78, 81, 83, 81, 78, 0,
        79, 83, 86, 83, 79, 76, 74, 0,
        78, 81, 83, 81, 78, 76, 74, 0,
        76, 78, 81, 78, 76, 78, 74, 0
    ],
    [
        [50, 62, 66, 69],
        [55, 62, 67, 71],
        [57, 64, 69, 73],
        [50, 62, 66, 69]
    ],
    0.52,
    "bell"
)

print("All subject soundtracks created successfully!")