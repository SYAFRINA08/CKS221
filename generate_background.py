import math
import wave
import struct
from pathlib import Path

RATE = 22050
BEAT = 0.48

melody = [
    72, 76, 79, 76, 74, 77, 81, 77,
    76, 79, 84, 79, 77, 76, 74, 0,
    72, 74, 76, 79, 81, 79, 76, 74,
    77, 81, 79, 76, 74, 76, 72, 0,
    76, 79, 81, 79, 77, 76, 74, 77,
    79, 84, 83, 79, 81, 77, 76, 0,
    72, 76, 79, 81, 79, 76, 74, 72,
    74, 77, 76, 74, 72, 76, 72, 0
]

chords = [
    [48, 60, 64, 67],
    [53, 60, 65, 69],
    [55, 62, 67, 71],
    [48, 60, 64, 67],
    [57, 60, 64, 69],
    [53, 60, 65, 69],
    [55, 62, 67, 71],
    [48, 60, 64, 67]
]

def frequency(note):
    return 440 * 2 ** ((note - 69) / 12)

def marimba(note, t):
    if note == 0:
        return 0

    f = frequency(note)
    attack = min(1, t / 0.025)
    decay = math.exp(-5 * t)
    release = min(1, max(0, (BEAT - t) / 0.06))

    return attack * decay * release * (
        math.sin(2 * math.pi * f * t)
        + 0.18 * math.sin(4 * math.pi * f * t)
        + 0.06 * math.sin(6 * math.pi * f * t)
    )

output = Path(
    "MODULES/feedback_reward/assets/background.wav"
)

output.parent.mkdir(parents=True, exist_ok=True)

frames = bytearray()
total_duration = len(melody) * BEAT

for i in range(int(RATE * total_duration)):
    t = i / RATE

    beat_index = min(int(t / BEAT), len(melody) - 1)
    note_time = t % BEAT

    lead = marimba(melody[beat_index], note_time)

    chord_index = (beat_index // 8) % len(chords)
    chord = chords[chord_index]

    chord_time = t % (BEAT * 8)
    chord_length = BEAT * 8

    envelope = math.sin(
        math.pi * chord_time / chord_length
    ) ** 2

    harmony = sum(
        math.sin(2 * math.pi * frequency(n) * t)
        for n in chord[1:]
    ) / 3

    bass_time = t % (BEAT * 2)

    bass = (
        math.sin(
            2 * math.pi * frequency(chord[0]) * bass_time
        )
        * math.sin(math.pi * bass_time / (BEAT * 2)) ** 2
    )

    sample = (
        0.28 * lead
        + 0.10 * harmony * envelope
        + 0.09 * bass
    )

    fade = min(1, t / 0.08, (total_duration - t) / 0.08)
    sample *= fade

    sample = max(-1, min(1, sample))

    frames.extend(
        struct.pack("<h", int(sample * 32767))
    )

with wave.open(str(output), "wb") as audio:
    audio.setnchannels(1)
    audio.setsampwidth(2)
    audio.setframerate(RATE)
    audio.writeframes(frames)

print("Playful adventure music created successfully!")
print(output)