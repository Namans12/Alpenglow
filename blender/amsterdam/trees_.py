# ---------- elms along both quays ----------
m, t, p = new('bark'); co = nd(t, 'ShaderNodeTexCoord').outputs['Object']; n1 = noise(t, stretch(t, co, (15, 15, 2.6)), 1., 9, .74); c = ramp(t, n1, [(.32, (.016, .014, .012)), (.52, (.062, .054, .045)), (.74, (.135, .120, .102))]); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, co, 1.4, 7, .7), .50, .66), .65), c, (.056, .074, .030)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .92; bumpof(t, p, n1, .05); BARK = m
src_ = open(os.path.join(HERE, 'street', 'trees_.py'), encoding='utf8').read(); exec(src_[src_.index('def street_maple'):src_.index('TC = {}')].replace("h * (.99 - clear)", "h * (.86 - clear)").replace(".60 + .36 * f", ".62 + .33 * f"))   # elms: no leader above the crown
LEAFC = dict(deep=[(.040, .088, .018), (.060, .122, .026), (.085, .155, .034), (.052, .104, .022)], mid=[(.056, .112, .022), (.084, .148, .034), (.112, .180, .042), (.070, .124, .026)], gold=[(.50, .35, .060), (.44, .28, .048), (.36, .32, .060), (.24, .26, .055), (.54, .42, .090)], turning=[(.10, .145, .036), (.22, .22, .050), (.38, .30, .060), (.085, .120, .030), (.46, .34, .062)], rust=[(.34, .17, .045), (.42, .25, .055), (.28, .13, .04), (.38, .30, .07)]); CLU = {}
def clusters(pal, big=1.):
    k = (pal, big)
    if k not in CLU: mt = leaf_mat(f'sway_{pal}{int(big * 10)}', LEAFC[pal], .5, .42); CLU[k] = [leaf_cluster(f'elm_{pal}{int(big * 10)}_{i}', mt, 200 + i, 8, .088 * big, .62) for i in range(6)]
    return CLU[k]
def leaves(T_, name, pal, gap, big, keep): P = T_.buds(gap, .07, lambda q: np.clip(.88 + .50 * vn(q[:, 0] * .5 + 5, q[:, 2] * .7 + q[:, 1] * .5, 3), .05, 1) * keep); print(name, 'sprays', len(P)); return P
def stand(objs, u, v, rz=0., s=1.):
    o_ = spot(u, v, Q - .03).translation
    for q in objs: q.location = o_; q.rotation_euler = (0, 0, rz); q.scale = (s,) * 3
LEAFY = not WINTER; k_ = .35 if QUICK else 1.; keep = by(.80, .66, 1.) * k_
NEAR = [(-23.4, 22.6, 61, 16.0, 5.6, 'deep', 'turning'), (-23.3, 36.0, 62, 15.2, 5.4, 'mid', 'gold'), (-23.5, 49.4, 63, 15.4, 5.3, 'deep', 'gold'), (9.9, 46.0, 64, 14.6, 4.9, 'mid', 'turning'), (9.8, 57.5, 65, 13.6, 4.7, 'deep', 'gold')]
for i, (u, v, sd, h, rc, a, c_) in enumerate(NEAR):
    T_ = street_maple(sd, h, rc, 12, .25, .92); o = [T_.mesh(f'elm{i}_wood', BARK)]
    if LEAFY: P = leaves(T_, f'elm{i}', '', .056, 1., keep); o.append(scatter(f'elm{i}_leaves', P, rng.uniform(.75, 1.25, len(P)), clusters(by(a, c_, ''), 1.1), tilt=.7))
    stand(o, u, v, sd * 1.7)
PRO = [street_maple(90 + i, h, rc, 10, .25, 1.45) for i, (h, rc) in enumerate(((14., 5.0), (15.2, 5.4), (12.8, 4.7)))]; WO = [T_.mesh(f'row{i}_wood', BARK) for i, T_ in enumerate(PRO)]; PP = [leaves(T_, f'row{i}', '', .115, 2., keep) for i, T_ in enumerate(PRO)] if LEAFY else []; RC = {}
for o in WO: o.location = (0, 0, -500)
def rowtree(u, v, i, pal, s=1.):
    o = WO[i].copy(); C.objects.link(o); q = [o]
    if LEAFY:
        if (i, pal) not in RC: RC[i, pal] = scatter(f'row{i}_{pal}', PP[i], rng.uniform(.8, 1.3, len(PP[i])), clusters(pal, 2.), tilt=.7); RC[i, pal].location = (0, 0, -500)
        l = RC[i, pal].copy(); C.objects.link(l); q.append(l)
    stand(q, u, v, rnd.uniform(0, 6.28), s)
AU = ('gold', 'turning', 'gold', 'rust', 'gold', 'turning'); SU = ('deep', 'mid')
k = 0
for v in np.arange(77., 330., 12.6):
    for u in (-23.4, 9.9): rowtree(u + rnd.uniform(-.3, .3), v + rnd.uniform(-1.5, 1.5) + (4 if u > 0 else 0), rnd.randrange(3), by(SU[k % 2], AU[(k * 5 + 1) % 6], ''), rnd.uniform(.86, 1.06)); k += 1
