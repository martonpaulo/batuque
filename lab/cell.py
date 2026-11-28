# Where a listener's pulse falls in a recording, with no beat tracker and no bar line (#75).
# A beat tracker may lock on half or twice the beat, and a bar folded on its choice hides that. This
# reads only how the onsets repeat: the beat T is the strongest period the full-band onsets repeat at
# between BEAT_S, refined on its fourth multiple; then, for the low band (the bumbo, the grave), the
# mid band (the lata, the snare, the clap) and the high band (the chimbal), the strokes a minute and
# how strongly the band's onsets repeat at T/2, T, 2T and 4T, from 0 to 1. A band that repeats at T
# strikes on every beat; one that repeats only at 2T or 4T marks every second beat, or the bar. The
# last column folds 4T in 16 steps, from the phase with the most low-band energy on step 1.
# The middle of the recording is read (SPAN): past its introduction, before its ending.
# Needs ffmpeg, numpy and librosa, as sections.py does: no model is downloaded.
# shortcut: reads a beat of 130 to 200 a minute only (BEAT_S); widen BEAT_S for a slower or faster style.
# usage: python cell.py <audio file>...   one block of lines a recording
#        python cell.py selftest          the checks at the end of this file
import os, subprocess, sys
import numpy as np

SR, HOP, NFFT = 22050, 256, 2048
RATE = SR / HOP                # onset frames a second: one every 12 ms
BANDS = {'low': (30, 130), 'mid': (300, 3000), 'high': (5000, 11000)}
FULL = (30, 11000)
BEAT_S = (0.30, 0.46)          # the beats looked for: 200 to 130 a minute
SPAN = (0.25, 0.85)            # the part of a recording that is read
REFINE_S = 0.03                # how far from four times the first reading the bar's own peak may be
STEPS = 16                     # of 4T, in the folded line
MIN_STROKE_S = 0.12            # two onsets nearer than this are one stroke
MIN_BARS = 4                   # a reading needs this many times 4T of sound
MARKS = ' .:-=+*#@'


def load(path):
    """The recording as mono float32 at SR, decoded by ffmpeg."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def flux(audio):
    """Each band's onset strength a frame: the rise of its log spectrum, summed over the band."""
    import librosa
    log = np.log1p(30 * np.abs(librosa.stft(audio, n_fft=NFFT, hop_length=HOP, center=False)))
    freqs = np.fft.rfftfreq(NFFT, 1 / SR)
    return {name: np.maximum(0, np.diff(log[(freqs >= low) & (freqs < high)], axis=1)).sum(axis=0) for name, (low, high) in {**BANDS, 'all': FULL}.items()}


def repeat(envelope):
    """The envelope's autocorrelation, 1 at no lag."""
    x = envelope - envelope.mean()
    spectrum = np.fft.rfft(x, 1 << int(np.ceil(np.log2(2 * len(x)))))
    r = np.fft.irfft(spectrum * np.conj(spectrum))[:len(x)]
    return r / (r[0] + 1e-12)


def at(r, seconds):
    """How strongly an envelope repeats at a period: the peak within two frames of it."""
    i = int(round(seconds * RATE))
    return float(r[max(1, i - 2):i + 3].max())


def strokes(envelope):
    """Onset peaks a minute: local maxima over a third of the 95th percentile, MIN_STROKE_S apart or more."""
    floor, gap = np.percentile(envelope, 95) / 3, int(MIN_STROKE_S * RATE)
    peaks, last = 0, -gap
    for i in range(1, len(envelope) - 1):
        if envelope[i] > floor and envelope[i] >= envelope[i - 1] and envelope[i] > envelope[i + 1] and i - last >= gap:
            peaks, last = peaks + 1, i
    return peaks / (len(envelope) / RATE / 60)


def read(audio):
    """The beat and each band's facts, or None when the recording's middle is too short to hold MIN_BARS bars."""
    seconds = len(audio) / SR
    body = audio[int(SPAN[0] * seconds * SR):int(SPAN[1] * seconds * SR)]
    if len(body) / SR < MIN_BARS * 4 * BEAT_S[1]:
        return None
    env = flux(body)
    full = repeat(env['all'])
    lags = np.arange(int(BEAT_S[0] * RATE), int(BEAT_S[1] * RATE))
    beat = lags[np.argmax(full[lags])] / RATE
    four = np.arange(int((4 * beat - REFINE_S) * RATE), int((4 * beat + REFINE_S) * RATE))  # a small error in T shows at 4T
    beat = four[np.argmax(full[four])] / RATE / 4
    step = np.arange(len(env['low'])) / RATE / (beat / 4)
    phase = max(range(4 * STEPS), key=lambda k: env['low'][((step + k / 4) % STEPS).astype(int) == 0].sum())
    bands = {}
    for name in BANDS:
        r = repeat(env[name])
        fold = np.array([env[name][((step + phase / 4) % STEPS).astype(int) == s].mean() for s in range(STEPS)])
        fold -= fold.min()
        bands[name] = dict(strokes=strokes(env[name]), repeat=[at(r, beat * k) for k in (0.5, 1, 2, 4)], fold=''.join(MARKS[int(round(v / (fold.max() + 1e-12) * (len(MARKS) - 1)))] for v in fold))
    return dict(beat=beat, full=[at(full, beat * k) for k in (0.5, 1, 2, 4)], bands=bands)


def show(title, got):
    print(f'# {title}')
    if got is None:
        print(f'  too short to read: its middle holds under {MIN_BARS} bars')
        return
    periods = lambda values: ', '.join(f'{name} {value:.2f}' for name, value in zip(('T/2', 'T', '2T', '4T'), values))
    print(f"  beat T {got['beat'] * 1000:.0f} ms ({60 / got['beat']:.0f} a minute); one cell of 4T {got['beat'] * 4000:.0f} ms; all bands repeat at {periods(got['full'])}")
    for name, band in got['bands'].items():
        print(f"  {name:4}  {band['strokes']:4.0f} strokes a minute; repeats at {periods(band['repeat'])}; {STEPS} steps of 4T |{band['fold']}|")


def selftest():
    # 40 s: a mid click on every beat of 0.35 s and a low thump on every second beat. The beat is 350 ms,
    # the mid band repeats at T, and the low band repeats at 2T and not at T
    beat, seconds = 0.35, 40
    t = np.arange(int(0.05 * SR)) / SR
    click, thump = np.hanning(len(t)) * np.sin(2 * np.pi * 1200 * t), np.hanning(len(t)) * np.sin(2 * np.pi * 70 * t)
    audio = np.zeros(seconds * SR, dtype=np.float32)
    for index, start in enumerate(np.arange(0, seconds - 1, beat)):
        i = int(start * SR)
        audio[i:i + len(t)] += click * 0.5
        if index % 2 == 0:
            audio[i:i + len(t)] += thump
    got = read(audio)
    assert abs(got['beat'] - beat) < 0.004, got['beat']
    mid, low = got['bands']['mid']['repeat'], got['bands']['low']['repeat']
    assert mid[1] > 0.8, mid       # at T
    assert low[2] > 0.8, low       # at 2T
    assert low[1] < 0.2, low       # and not at T
    assert abs(got['bands']['mid']['strokes'] - 60 / beat) < 12, got['bands']['mid']['strokes']
    assert abs(got['bands']['low']['strokes'] - 30 / beat) < 6, got['bands']['low']['strokes']
    assert read(audio[:5 * SR]) is None  # five seconds hold no four bars in their middle
    print('selftest ok')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit('usage: python cell.py <audio file>... | selftest')
    if sys.argv[1] == 'selftest':
        selftest()
    else:
        for path in sys.argv[1:]:
            show(os.path.basename(path), read(load(path)))
