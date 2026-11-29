# The production facts of a recording, read with no model and no stem: how loud and how dense it is,
# where its spectrum sits, how wide it is, and how much sound stays between two strokes. They say how far
# a show's render is from a finished record in the things a listener hears as «produced» or «artificial».
# usage: python mix.py <audio file>...            one row of facts per recording
#        python mix.py rhythm <rhythm> [render]   every counted reference, the mean of the songs, and the render against them
#        python mix.py selftest                   the checks at the end of this file
# Needs ffmpeg and numpy only. Every fact but the loudness is read over the recording's body: the seconds
# whose level is within BODY_DB of the median, so an introduction, a stop or a thin scene does not colour
# it. A recording that full-spans.json cuts into spans gives one row per span, each weighing as one song.
import os, re, subprocess, sys
import numpy as np

from sections import BANDS as LAB_BANDS, BODY_DB, SILENT_DB, counted

SR = 44100
BANDS = [*LAB_BANDS[:-1], (8000, 16000)]  # analyze.py's nine bands, whole at this rate
FRAME = 1024                   # 23 ms: short enough to see the gap between two sixteenths at 171 BPM
CREST_S = 3                    # the crest is read over windows of this length: a bar or two
WIDTH_BANDS = [('low', 20, 120), ('mid', 120, 4000), ('high', 4000, 16000)]
GAP_DB = 20                    # a frame this far under the loud frames (their 90th percentile) is a gap


def cut(span):
    """ffmpeg's arguments that read only `span`, [from, to] in seconds, or the whole file for None."""
    return ['-ss', str(span[0]), '-to', str(span[1])] if span else []


def load(path, span=None):
    """The recording as float32 stereo at SR (a mono file gives two equal channels), decoded by ffmpeg."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', *cut(span), '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)


def loudness(path, span=None):
    """(integrated loudness in LUFS, loudness range in LU, true peak in dBTP), by ffmpeg's EBU R 128 meter."""
    log = subprocess.run(['ffmpeg', '-nostats', *cut(span), '-i', path, '-filter_complex', 'ebur128=peak=true', '-f', 'null', '-'], check=True, capture_output=True, text=True).stderr
    summary = log[log.rfind('Summary:'):]
    read = lambda name: float(re.search(name + r':\s+(-?[\d.]+|-inf)', summary).group(1))
    return read('I'), read('LRA'), read('Peak')


def body(audio):
    """The seconds at the recording's body level, joined: (stereo samples, their share of the recording)."""
    seconds = len(audio) // SR
    level = np.array([10 * np.log10(float(np.mean(audio[i * SR:(i + 1) * SR] ** 2)) + 1e-20) for i in range(seconds)])  # both channels: a wide sound counts
    sounding = level > SILENT_DB
    if not sounding.any():
        return audio[:0], 0.0
    keep = level >= np.median(level[sounding]) - BODY_DB
    return np.concatenate([audio[i * SR:(i + 1) * SR] for i in range(seconds) if keep[i]]), float(keep.mean())


def spectrum(signal):
    """The mean power spectrum of a mono signal over Hann windows of 8192 samples: (frequencies, power)."""
    size = 8192
    window = np.hanning(size)
    frames = [signal[at:at + size] * window for at in range(0, len(signal) - size + 1, size // 2)]
    power = np.mean([np.abs(np.fft.rfft(frame)) ** 2 for frame in frames], axis=0)
    return np.fft.rfftfreq(size, 1 / SR), power


def in_band(freqs, power, low, high):
    return float(power[(freqs >= low) & (freqs < high)].sum())


def facts(path, span=None):
    """One recording's production facts, as a dict of numbers. A recording with no second of sound is refused."""
    lufs, lra, peak = loudness(path, span)
    sound, share = body(load(path, span))
    if not len(sound):
        sys.exit(f'{path}: no sound to read')
    mid, side = sound.mean(axis=1), (sound[:, 0] - sound[:, 1]) / 2
    freqs, power = spectrum(mid)
    _f, side_power = spectrum(side)
    total = in_band(freqs, power, BANDS[0][0], BANDS[-1][1]) + 1e-20
    step = CREST_S * SR
    crest = [20 * np.log10(np.abs(mid[at:at + step]).max() / (np.sqrt(np.mean(mid[at:at + step] ** 2)) + 1e-9) + 1e-9) for at in range(0, len(mid) - step + 1, step)]
    level = np.array([10 * np.log10(float(np.mean(mid[at:at + FRAME] ** 2)) + 1e-12) for at in range(0, len(mid) - FRAME + 1, FRAME)])
    loud = np.percentile(level, 90)
    return dict(
        lufs=lufs, lra=lra, peak=peak, plr=peak - lufs, body=share,
        crest=float(np.median(crest)),
        bands=[10 * np.log10(in_band(freqs, power, low, high) / total + 1e-12) for low, high in BANDS],
        width=[10 * np.log10((in_band(freqs, side_power, low, high) + 1e-20) / (in_band(freqs, power, low, high) + 1e-20)) for _n, low, high in WIDTH_BANDS],
        floor=float(np.percentile(level, 10) - loud),
        gaps=float((level < loud - GAP_DB).mean()),
    )


NUMBERS = ['lufs', 'lra', 'plr', 'crest', 'floor', 'gaps']
HEAD = (f"  {'':<34} {'LUFS':>5} {'LRA':>5} {'PLR':>5} {'crest':>5} {'floor':>5} {'gaps':>5}  bands, dB share "
        + ' '.join(f'{low:>5}' for low, _high in BANDS) + '  side to mid ' + ' '.join(f'{name:>5}' for name, _low, _high in WIDTH_BANDS))


def line(name, got):
    return (f"  {name[:34]:<34} {got['lufs']:5.1f} {got['lra']:5.1f} {got['plr']:5.1f} {got['crest']:5.1f} {got['floor']:5.1f} {got['gaps']:5.2f}                  "
            + ' '.join(f'{v:+5.1f}' for v in got['bands']) + '              ' + ' '.join(f'{v:+5.1f}' for v in got['width']))


def mean(rows):
    """The mean of the songs, each weighing the same."""
    return {**{key: float(np.mean([row[key] for row in rows])) for key in NUMBERS}, **{key: list(np.mean([row[key] for row in rows], axis=0)) for key in ('bands', 'width')}}


def spread(rows, key, index=None):
    values = [row[key] if index is None else row[key][index] for row in rows]
    return min(values), max(values)


def against(render, rows):
    """The render's facts that fall outside what the references span, as lines of text."""
    out = []
    names = {**{key: (key, None) for key in NUMBERS}, **{f'band {low}-{high} Hz': ('bands', i) for i, (low, high) in enumerate(BANDS)}, **{f'width {name}': ('width', i) for i, (name, _l, _h) in enumerate(WIDTH_BANDS)}}
    for label, (key, index) in names.items():
        low, high = spread(rows, key, index)
        value = render[key] if index is None else render[key][index]
        if value < low or value > high:
            out.append(f'  {label:<20} {value:+7.2f}   references {low:+7.2f} to {high:+7.2f}   {"under" if value < low else "over"} by {min(abs(value - low), abs(value - high)):.2f}')
    return out


def selftest():
    import tempfile, wave
    with tempfile.TemporaryDirectory() as folder:
        def write(name, left, right):
            path = os.path.join(folder, name)
            with wave.open(path, 'wb') as out:
                out.setnchannels(2), out.setsampwidth(2), out.setframerate(SR)
                out.writeframes((np.stack([left, right], axis=1) * 32767).astype('<i2').tobytes())
            return path
        t = np.arange(8 * SR) / SR
        tone = 0.25 * np.sin(2 * np.pi * 1500 * t)
        steady = facts(write('steady.wav', tone, tone))
        assert steady['bands'][5] > -0.5 and steady['bands'][1] < -40, steady['bands']   # all of it from 1 to 2 kHz
        assert steady['width'][1] < -60 and abs(steady['crest'] - 3.0) < 0.2 and steady['gaps'] == 0, steady
        assert abs(steady['lufs'] - (-10.9)) < 1.0, steady['lufs']                      # two channels of a 1.5 kHz sine at 0.25: -12.7 LUFS before the K weighting, which adds about 1.8 dB there
        clicks = tone * (np.mod(t, 0.5) < 0.05)                                           # 50 ms of tone, then 450 ms of nothing
        dry = facts(write('dry.wav', clicks, clicks))
        assert dry['gaps'] > 0.8 and dry['floor'] < -60 and dry['crest'] > 12, dry
        wide = facts(write('wide.wav', tone, -tone))
        assert wide['width'][1] > 40, wide['width']
    print('selftest ok')


def main(words):
    if words == ['selftest']:
        return selftest()
    if words[:1] == ['rhythm'] and len(words) in (2, 3):
        rows = []
        print(HEAD)
        for name, path, spans in counted(words[1]):
            for span in spans or [None]:
                rows.append(facts(path, span))
                print(line(name if span is None else f'{name} {span[0]}-{span[1]} s', rows[-1]))
        if not rows:
            sys.exit(f'no counted recording of {words[1]} in the lab\'s data')
        print(line('mean of the songs', mean(rows)))
        if len(words) == 3:
            render = facts(words[2])
            print(line(os.path.basename(words[2]), render))
            print('outside the references:')
            print('\n'.join(against(render, rows)) or '  nothing')
        return
    if not words:
        sys.exit('usage: python mix.py <audio file>... | rhythm <rhythm> [render] | selftest')
    print(HEAD)
    for path in words:
        print(line(os.path.basename(path), facts(path)))


if __name__ == '__main__':
    main(sys.argv[1:])
