# How a recording enters a drop at second AT: the level of short windows after it against the body before it.
# usage: python drop.py <audio file> <AT seconds> [--after S]
#        python drop.py selftest
# The body is the BODY_S seconds that end LEAD_S before AT. Prints the fall of the first second, the deepest
# 250 ms and 50 ms windows of the AFTER_S seconds after AT, and every 250 ms window, whole and in three bands.
# Needs ffmpeg and numpy only.
import subprocess, sys
import numpy as np

SR = 22050
BODY_S, LEAD_S, AFTER_S = 4, 1, 5
WINDOW_S, SHORT_S = 0.25, 0.05
BANDS = [('under 150 Hz', 0, 150), ('150 Hz to 2.5 kHz', 150, 2500), ('over 2.5 kHz', 2500, SR / 2)]


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def level(piece):
    return 10 * np.log10(float(np.mean(piece ** 2)) + 1e-12)


def band(audio, low, high):
    spectrum = np.fft.rfft(audio)
    freqs = np.fft.rfftfreq(len(audio), 1 / SR)
    spectrum[(freqs < low) | (freqs >= high)] = 0
    return np.fft.irfft(spectrum, len(audio)).astype(np.float32)


def windows(audio, start, seconds, size):
    step = int(size * SR)
    first = int(start * SR)
    return [level(audio[at:at + step]) for at in range(first, min(len(audio) - step, first + int(seconds * SR)) + 1, step)]


def read(audio, at, after=AFTER_S):
    body = lambda sound: level(sound[int((at - LEAD_S - BODY_S) * SR):int((at - LEAD_S) * SR)])
    out = dict(
        first_second=level(audio[int(at * SR):int((at + 1) * SR)]) - body(audio),
        deepest=min(windows(audio, at, after, WINDOW_S)) - body(audio),
        deepest_short=min(windows(audio, at, after, SHORT_S)) - body(audio),
        bands={},
        all=[value - body(audio) for value in windows(audio, at, after, WINDOW_S)],
    )
    for name, low, high in BANDS:
        part = band(audio, low, high)
        out['bands'][name] = [value - body(part) for value in windows(part, at, after, WINDOW_S)]
    return out


def selftest():
    t = np.arange(12 * SR) / SR
    tone = (0.5 * np.sin(2 * np.pi * 440 * t)).astype(np.float32)
    tone[6 * SR:] *= 0.25                      # 12 dB down from second 6
    tone[int(7.5 * SR):int(7.75 * SR)] = 0     # and one window of silence
    got = read(tone, 6)
    assert abs(got['first_second'] + 12) < 0.2, got['first_second']
    assert got['deepest'] < -40 and got['deepest_short'] < -80, got   # a 250 ms window is a whole number of samples: three of the tone's stay in it
    assert abs(got['all'][0] + 12) < 0.2 and got['all'][6] < -40, got['all']
    assert abs(got['bands']['150 Hz to 2.5 kHz'][0] + 12) < 0.3, got['bands']
    print('selftest ok')


def main(words):
    if words == ['selftest']:
        return selftest()
    after = AFTER_S
    if '--after' in words:
        after = float(words[words.index('--after') + 1])
        words = words[:words.index('--after')]
    if len(words) != 2:
        sys.exit('usage: python drop.py <audio file> <AT seconds> [--after S] | selftest')
    got = read(load(words[0]), float(words[1]), after)
    print(f"first second {got['first_second']:+.1f} dB; deepest 250 ms window {got['deepest']:+.1f} dB; deepest 50 ms window {got['deepest_short']:+.1f} dB, against the body")
    print(f"  {'all bands':<18} " + ' '.join(f'{value:+5.1f}' for value in got['all']))
    for name, values in got['bands'].items():
        print(f'  {name:<18} ' + ' '.join(f'{value:+5.1f}' for value in values))


if __name__ == '__main__':
    main(sys.argv[1:])
