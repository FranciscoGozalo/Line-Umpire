"""The coin's own sound, made here: no recording of anybody's. A flick off the thumb, the ring of it turning in the air, three
contacts with the court and the rattle as it settles, in step with the toss on the screen (src/core/coin.js).

A struck disc rings at a handful of pitches that aren't in tune with each other, each dying away in its own time, and one that
turns is heard brighter and duller with every half turn. Five of them, each a coin of a slightly different weight."""
import sys, wave, numpy as np
SR = 48000
DIP, LAND, ONE, TWO, LENGTH = 0.12, 1.32, 1.68, 1.88, 2.0
MODES = [(1.0, 1.0, 1.0), (1.52, .55, .82), (2.31, .8, .62), (2.98, .42, .5), (3.77, .34, .4), (4.61, .2, .3)]  # of the lowest: pitch, how loud, how long
def ring(n, base, long, soft, rng):
    t = np.arange(n) / SR; out = np.zeros(n)
    for i, (f, a, d) in enumerate(MODES):
        f = base * f * (1 + rng.uniform(-.006, .006))
        if f > 19000: continue
        beat = 1 + .12 * np.sin(2 * np.pi * rng.uniform(5, 9) * t + rng.uniform(0, 6))
        out += a * soft ** i * np.exp(-t / (long * d)) * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * beat
    return out
def tap(n, rng, low, high, long):  # the knock itself: a breath of noise, coloured
    x = rng.normal(size=n) * np.exp(-np.arange(n) / SR / long); X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR)
    return np.fft.irfft(X * np.exp(-((np.log(np.maximum(f, 1)) - np.log((low * high) ** .5)) / np.log(high / low) * 1.6) ** 2), n)
def coin(k):
    rng = np.random.default_rng(41 + k); n = int(LENGTH * SR); out = np.zeros(n); base = [3150, 2880, 3420, 3020, 3290][k]; half = [8, 9, 8, 9, 9][k]
    def put(at, x, level): i = int(at * SR); m = min(n - i, len(x)); out[i:i + m] += x[:m] * level
    # off the thumb, and round in the air until it lands: louder as each face goes by, quieter at the top of its flight
    fly = int((LAND - DIP) * SR); t = np.arange(fly) / SR; rate = half / (1.2 + .41)
    turn = .62 + .38 * np.abs(np.cos(np.pi * rate * t)) ** 1.6
    put(DIP, ring(fly, base, .85, .82, rng) * turn * np.minimum(1, (fly - np.arange(fly)) / (SR * .004)), .5); put(DIP, tap(int(.03 * SR), rng, 1800, 7000, .004), .5)
    # the court: a low knock and a short ring, less each time
    for at, level, long in [(LAND, 1, .3), (ONE, .42, .2), (TWO, .2, .14)]:
        put(at, ring(int(.7 * SR), base * rng.uniform(.985, 1.015), long, .7, rng), .5 * level); put(at, tap(int(.05 * SR), rng, 380, 2200, .007), 1.1 * level); put(at, tap(int(.02 * SR), rng, 2500, 9000, .002), .5 * level)
    # round to a stop: ever closer, ever lighter touches
    at, gap = TWO + .07, .045
    while at < LENGTH - .06: put(at, ring(int(.12 * SR), base * 1.02, .05, .6, rng), .045); at += gap; gap *= .86
    out[-int(.1 * SR):] *= np.linspace(1, 0, int(.1 * SR)) ** 2
    out -= out.mean(); return out / np.abs(out).max() * 10 ** (-10 / 20)
if __name__ == '__main__':
    for k in range(5):
        w = wave.open(f"{sys.argv[1]}/coin{'' if k == 0 else f'_t{k + 1}'}.wav", 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((coin(k) * 32767).round().astype('<i2').tobytes()); w.close()
