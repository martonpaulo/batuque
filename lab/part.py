# One part of a show, read alone: when its takes speak, how they are tuned, how long they ring, how bright they are and how
# far the show retunes them; and the pitched layer of a mix, for the band an instrument must sit in when no stem exists.
# usage: python part.py takes <rhythm> <voice>        every take the voice plays, then the notes of the show
#        python part.py pitched <rhythm>              the pitched layer of each counted reference: its opening and its body
#        python part.py pitched <audio> <from> <to>   the same for a stretch of one file, in seconds
#        python part.py selftest                      the checks at the end of this file
# Needs ffmpeg, node, numpy and librosa. The pitched layer is a median filter's (HPSS): it holds every held sound, a voice too.
import json, math, os, subprocess, sys
import librosa
import numpy as np

from sections import counted

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 44100
SPEAKS = 0.25                  # of the peak: a take speaks when it first reaches this level
EDGE = 1500                    # Hz: a take's brightness is what is over this against what is under it
BANDS = [(250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000)]
OPENING = (2, 22)              # seconds from the start of the music
BODY = (60, 90)
RIGHT_LFO = 1.13               # the studio's right chorus copy moves this much faster (CHORUS_RATE_SPREAD)


def load(path, rate=SR, span=()):
    cut = ['-ss', str(span[0]), '-to', str(span[1])] if span else []
    raw = subprocess.run(['ffmpeg', '-v', 'error', *cut, '-i', path, '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def db(power):
    return 10 * math.log10(power + 1e-20)


def take_facts(x, root=None):
    """A take's start in ms, its tuning against `root` in cents, its level 0.2 s after the start and its brightness in dB."""
    start = int(np.argmax(np.abs(x) >= SPEAKS * np.abs(x).max()))
    level = lambda t: db(float(np.mean(x[start + int(t * SR):start + int((t + 0.03) * SR)] ** 2))) if start + int((t + 0.03) * SR) <= len(x) else float('nan')
    power = np.abs(np.fft.rfft(x[start:start + SR // 4], 32768)) ** 2
    freqs = np.fft.rfftfreq(32768, 1 / SR)
    cents = float('nan')
    held = x[start + int(0.03 * SR):start + int(0.25 * SR)]
    if root is not None and len(held) > 4096:
        hz = librosa.yin(held, fmin=librosa.midi_to_hz(root - 2), fmax=librosa.midi_to_hz(root + 2), sr=SR, frame_length=4096, hop_length=512)
        cents = 100 * (float(np.median(librosa.hz_to_midi(hz))) - root)
    return dict(start=1000 * start / SR, cents=cents, ring=level(0.2) - level(0),
                bright=db(power[(freqs >= EDGE) & (freqs < 6000)].sum()) - db(power[(freqs >= 80) & (freqs < EDGE)].sum()))


def pitched(x, rate):
    """The bands of the pitched layer, in dB of its 250 Hz to 8 kHz, then 1 to 4 kHz against 250 Hz to 1 kHz."""
    layer, _strokes = librosa.decompose.hpss(np.abs(librosa.stft(x, n_fft=4096, hop_length=1024)), margin=2.0)
    freqs, power = librosa.fft_frequencies(sr=rate, n_fft=4096), (layer ** 2).sum(axis=1)
    share = [float(power[(freqs >= low) & (freqs < high)].sum()) for low, high in BANDS]
    return [db(part / sum(share)) for part in share] + [db((share[2] + share[3]) / (share[0] + share[1]))]


def takes(rhythm, voice):
    plan = json.loads(subprocess.run(['node', os.path.join(HERE, 'plan.mjs'), rhythm, voice], check=True, capture_output=True, text=True).stdout)
    notes, facts = plan['notes'], {}
    for file, root in sorted({(note['file'], note['root']) for note in notes}):
        got = facts[file] = take_facts(load(os.path.join(HERE, '..', 'sounds', f'{file}.wav')), root)
        print(f"  {file:<28} speaks at {got['start']:5.1f} ms   tuning {got['cents']:+5.1f} cents   after 0.2 s {got['ring']:+6.1f} dB   over 1.5 kHz {got['bright']:+6.1f} dB")
    print(f'  the show: {len(notes)} notes' + ' ' * 22 + 'median   10 to 90 %          most')
    rows = {'speaks after its place, ms': [facts[n['file']]['start'] / n['rate'] for n in notes], 'retuned, semitones': [abs(12 * math.log2(n['rate'])) for n in notes],
            'level 0.2 s after, dB': [facts[n['file']]['ring'] for n in notes], 'over 1.5 kHz, dB': [facts[n['file']]['bright'] for n in notes]}
    for name, values in rows.items():
        print(f'  {name:<36} {np.nanmedian(values):8.1f}   {np.nanpercentile(values, 10):6.1f} to {np.nanpercentile(values, 90):6.1f}   {np.nanmax(values):8.1f}')
    if plan['chorus']:
        bend = [1200 * math.log2(1 + 2 * math.pi * plan['chorus']['rate'] * spread * plan['chorus']['depth']) for spread in (1, RIGHT_LFO)]
        print(f'  the chorus bends its two copies by {bend[0]:.0f} and {bend[1]:.0f} cents')


def row(name, values):
    print(f'  {name[:40]:<40} ' + ' '.join(f'{v:+6.1f}' for v in values))


def layers(words):
    print(f"  {'pitched layer, dB':<40} " + ' '.join(f'{low:>6}' for low, _high in BANDS) + '  1-4 kHz against 250-1000 Hz')
    if len(words) == 3:
        return row(os.path.basename(words[0]), pitched(load(words[0], SR // 2, (float(words[1]), float(words[2]))), SR // 2))
    found = {'opening': [], 'body': []}
    for name, path, spans in counted(words[0]):
        first = spans[0][0] if spans else 0
        for part, (start, end) in (('opening', OPENING), ('body', BODY)):
            found[part].append(pitched(load(path, SR // 2, (first + start, first + end)), SR // 2))
            row(f'{name[:30]} {part}', found[part][-1])
    if not found['body']:
        sys.exit(f"no counted recording of {words[0]} in the lab's data")
    for part, rows in found.items():
        row(f'mean of the songs, {part}', np.mean(rows, axis=0))


def selftest():
    t = np.arange(SR) / SR
    late = np.concatenate([np.zeros(int(0.05 * SR)), 0.5 * np.sin(2 * np.pi * 440 * t)]).astype(np.float32)
    got = take_facts(late, 69)
    assert abs(got['start'] - 50) < 1 and abs(got['cents']) < 2 and abs(got['ring']) < 0.5 and got['bright'] < -30, got
    fading = (np.exp(-t / 0.05) * np.sin(2 * np.pi * 3000 * t)).astype(np.float32)
    got = take_facts(fading)
    assert got['ring'] < -30 and got['bright'] > 30 and math.isnan(got['cents']), got
    low, high = (pitched((0.3 * np.sin(2 * np.pi * hz * t)).astype(np.float32), SR) for hz in (400, 3000))
    assert low[0] > -0.5 and low[-1] < -30 and high[3] > -0.5 and high[-1] > 30, (low, high)
    print('selftest ok')


if __name__ == '__main__':
    words = sys.argv[1:]
    if words == ['selftest']:
        selftest()
    elif words[:1] == ['takes'] and len(words) == 3:
        takes(*words[1:])
    elif words[:1] == ['pitched'] and len(words) in (2, 4):
        layers(words[1:])
    else:
        sys.exit('usage: python part.py takes <rhythm> <voice> | pitched <rhythm> | pitched <audio> <from> <to> | selftest')
