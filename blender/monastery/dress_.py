# ---------- butter lamps, prayer flags, electric bulbs ----------
b = Lane(); r = np.random.default_rng(14); L_ = math.hypot(RW[1][0] - RW[0][0], RW[1][1] - RW[0][1])
for k, u in enumerate((1.20, 1.72, 2.28, 2.80, 3.42, 3.95, 4.52, 5.02, 5.66, 6.22, 6.85)):
    p_ = capR(u, r.uniform(-.06, .08)) + [0, 0, .008]; s = r.uniform(.88, 1.10) * (1.12 if k % 4 == 0 else 1.); h = .155 * s
    lathe(b, 'brass', p_, [(0, 0), (.052 * s, 0), (.052 * s, .008 * s), (.042 * s, .018 * s), (.018 * s, .034 * s), (.013 * s, .052 * s), (.021 * s, .060 * s), (.013 * s, .068 * s), (.014 * s, .085 * s), (.034 * s, .098 * s), (.056 * s, .118 * s), (.065 * s, .146 * s), (.070 * s, h), (.066 * s, h), (.061 * s, .143 * s), (.057 * s, .136 * s)], 30); lathe(b, 'butter', p_ + [0, 0, .137 * s], [(0, .003), (.030 * s, .002), (.058 * s, 0)][::-1], 24); b.log('wblack', Vector(p_ + [0, 0, .137 * s]), Vector(p_ + [.002, 0, .160 * s]), .0028, 6, 'wblack', 0); q = p_ + [0, 0, .178 * s]; FLAMES.append(tuple(q)); lamp(f'flame{k}', q + [0, 0, .012], .95, (1., .47, .14), .011)
o = b.make('butterlamps')
def sag(a, c_, d_, n=60): a, c_ = np.array(a, float), np.array(c_, float); s = np.linspace(0, 1, n); return [tuple(a + (c_ - a) * q - np.array([0, 0, d_ * 4 * q * (1 - q)])) for q in s]
def line(a, c_, d_, r_, size, gap, k0): P = sag(a, c_, d_); b_ = Lane(); tube(b_, 'string', P, r_, 5); b_.make(f'string{len(STRINGS)}'); STRINGS.append((P, size, gap, k0))
b = Lane(); pole = capS(.25, 0.); b.log('wood', Vector(pole - [0, 0, .3]), Vector(pole + [.02, 0, 1.30]), .026, 9, 'wood', .02); b.make('pole')
line(pole + [.02, 0, 1.24], (3.55, 3.6, 2.55), .36, .0035, .255, .045, 0)                            # from the pole, across us, to the long house
line(pole + [.02, 0, 1.27], (9.6, 91.4, 9.2), 3.2, .010, .62, .30, 2); line((14., 92., 11.4), (47., 183., 38.), 5., .030, 1.15, .7, 1); line((19., 93., 11.4), (66., 189., 42.), 7., .030, 1.15, .7, 3)
b = Lane()                                                                      # bulbs under tin shades on the long house and by the doors up the hill
for u in (.9, 6.8): q = nm @ Vector((u, -.42, 1.62)); b.log('iron', nm @ Vector((u, 0, 1.78)), q + Vector((0, 0, .10)), .010, 6, 'iron', 0); lathe(b, 'iron', q, [(.13, 0), (.035, .08), (.03, .13), (0, .13)], 14); lathe(b, 'lampglass', q - Vector((0, 0, .045)), [(0, 0), (.032, .02), (.030, .05), (.015, .075)], 10); lamp(f'lamp_near{u:.0f}', q - Vector((0, 0, .09)), 16, (1., .60, .29), .03)
for j, (x, y, z, e) in enumerate(((7.0, 87.2, 2.4, 300), (13., 90.2, 3.4, 260), (24.5, 92.5, 6.2, 240), (33., 117., 11.5, 500), (47., 180.5, 30., 1100), (62., 184., 31., 1100), (76., 185.5, 34., 1000))): lathe(b, 'lampglass', (x, y, z), [(0, 0), (.14, .08), (.14, .2), (0, .3)], 8); lamp(f'lamp_far{j}', (x, y - .7, z), e, (1., .60, .30), .2)
b.make('bulbs')
# chortens on the slope: stepped base, white bell, thirteen gold rings, sun and moon
b = Lane()
for x, y, s in ((9.4, 58., 1.), (12.6, 60.5, .78)):
    z = float(hill(np.array([x]), np.array([y]))[0]) - .5
    for k, (w, h0, h1) in enumerate(((3.4, 0, .9), (2.9, .9, 1.9), (3.1, 1.9, 2.1), (2.4, 2.1, 2.45), (2.0, 2.45, 2.8), (1.6, 2.8, 3.1))): b.box('limefar', (x, y, z + (h0 + h1) / 2 * s), (w * s, w * s, (h1 - h0) * s), Euler((0, 0, .3)))
    lathe(b, 'limefar', (x, y, z + 3.1 * s), [(.66 * s, 0), (.86 * s, .5 * s), (.90 * s, .9 * s), (.70 * s, 1.25 * s), (.30 * s, 1.42 * s)], 24); b.box('limefar', (x, y, z + 4.62 * s), (.56 * s, .56 * s, .26 * s), Euler((0, 0, .3))); lathe(b, 'wred', (x, y, z + 4.75 * s), [(.24 * s, 0), (.06 * s, 1.5 * s)], 14); [lathe(b, 'gold', (x, y, z + (4.8 + .11 * k) * s), [((.25 - .0135 * k) * s, 0), ((.28 - .0135 * k) * s, .03 * s), ((.25 - .0135 * k) * s, .06 * s)], 14) for k in range(13)]; lathe(b, 'gold', (x, y, z + 6.25 * s), [(.22 * s, 0), (.24 * s, .05 * s), (.05 * s, .12 * s), (.12 * s, .28 * s), (0, .5 * s)], 14)
b.make('chortens')
