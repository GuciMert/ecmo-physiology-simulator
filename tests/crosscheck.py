#!/usr/bin/env python3
"""Independent re-implementation of the engine's equations with SciPy.

Reads tests/crosscheck_cases.json (written by `node tests/crosscheck_cases.js`),
recomputes every case from the parameter set alone, and writes tests/validation.json.
Written from docs/mathematical-model.md, not from model.js, so that a slip in one
implementation shows as a disagreement.
"""
import json, math, hashlib, os, sys
import numpy as np
from scipy.integrate import solve_ivp
from scipy.optimize import brentq

HERE = os.path.dirname(os.path.abspath(__file__))
INCH = 0.0254

def si_of(p):
    rho, c = p['bloodRhoKgPerM3'], p['bloodCpJPerKgK']
    Q = p['pumpFlowMlPerKgMin'] * p['massKg'] * 1e-6 / 60
    idm = p['tubingIdInch'] * INCH
    tubing_ml = math.pi * (idm / 2) ** 2 * p['tubingLengthM'] * 1e6
    Vprime = tubing_ml + p['oxygenatorPrimeMl'] + p['pumpHeadPrimeMl'] + p['heatExchangerPrimeMl'] + p['otherPrimeMl']
    h, k = p['hExtWPerM2K'], p['pvcKWPerMK']
    od = idm + 2 * p['tubingWallM']
    Ao, Am = math.pi * od * p['tubingLengthM'], math.pi * (idm + p['tubingWallM']) * p['tubingLengthM']
    ua_tube = 1 / (1 / (h * Ao) + p['tubingWallM'] / (k * Am))
    UA = ua_tube + h * (p['oxygenatorAreaM2'] + p['pumpHeadAreaM2'])
    return dict(Q=Q, mdot=Q * rho, c=c, GF=Q * p['gasToBloodRatio'], CO=p['cardiacOutputMlPerKgMin'] * p['massKg'] * 1e-6 / 60,
                VO2=p['vo2MlPerKgMin'] * p['massKg'], met=p['metabolicKcalPerKgDay'] * p['massKg'] * 4184 / 86400,
                Cp=p['massKg'] * p['bodyCpJPerKgK'], Cc=Vprime * 1e-6 * rho * c, UA=UA, Vprime=Vprime)

def rho_vsat(T):
    psat = 610.94 * math.exp(17.625 * T / (T + 243.04))
    return psat * 0.018015 / (8.314 * (T + 273.15))

def rates(t, y, p, s):
    Tp, Tc = y
    env = p['patientUA_WPerK'] * (Tp - p['roomC'])
    warmer = min(p['warmerMaxW'], max(0.0, p['warmerMaxW'] * (p['warmerSetC'] - Tp) / p['warmerBandK'])) if p['warmerOn'] >= 0.5 else 0.0
    exch = s['mdot'] * s['c'] * (Tc - Tp)
    room = s['UA'] * (Tc - p['roomC'])
    gas = s['GF'] * (p['gasRhoKgPerM3'] * p['gasCpJPerKgK'] * (Tc - p['gasInC']) + rho_vsat(Tc) * p['latentHeatJPerKg']) if s['GF'] > 0 else 0.0
    he = p['heEffectiveness'] * s['mdot'] * s['c'] * (p['bathC'] - Tc) if p['heOn'] >= 0.5 else 0.0
    return [(s['met'] - env + warmer + exch) / s['Cp'], (-exch - room - gas + he) / s['Cc']]

def thermal(p, s, times):
    sol = solve_ivp(rates, (0, times[-1]), [37.0, p['primeC']], t_eval=times, args=(p, s), method='DOP853', rtol=1e-10, atol=1e-12)
    return sol.y[0], sol.y[1]

def content(sat, po2, hb):
    return 1.34 * hb * sat + 0.003 * po2

def oxygen(p, s, hb):
    Q, CO = s['Q'] * 6e4, s['CO'] * 6e4
    k = s['VO2'] / (10 * CO)
    R = min(0.95, p['recircFraction'] * p['pumpFlowMlPerKgMin'] / p['recircQrefMlPerKgMin']) if Q > 0 else 0.0
    Qeff = min(Q * (1 - R), CO)
    a, f = Qeff / CO, p['lungFraction']
    Cout_full, Csat = content(1.0, p['outletPo2MmHg'], hb), content(0.98, 100, hb)
    max_transfer = p['ratedFlowLPerMin'] * 10 * (content(p['outletSat'], 100, 12) - content(0.75, 40, 12))
    def arterial(Cv):
        Cin = R * Cout_full + (1 - R) * Cv
        if Q > 0:
            if Q * 10 * (Cout_full - Cin) <= max_transfer:
                Cout = Cout_full
            else:   # rated: solve C_in - R C_out = (1-R) C_v and C_out - C_in = T/(10 Q) as a 2x2 system
                Cin, Cout = np.linalg.solve([[1.0, -R], [-1.0, 1.0]], [(1 - R) * Cv, max_transfer / (10 * Q)])
        else:
            Cout = Cout_full
        Cpa = a * Cout + (1 - a) * Cv
        return (1 - f) * Cpa + f * Csat
    g = lambda Cv: arterial(Cv) - k - Cv
    hi = max(Cout_full, Csat)
    if g(0.0) < 0:
        Cv, deficit = 0.0, True
    else:
        Cv, deficit = brentq(g, 0.0, hi, xtol=1e-13), False
    Ca = arterial(Cv)
    dA = (1 - f) * (a * 0.003 * p['outletPo2MmHg'] + (1 - a) * 0.12) + f * 0.3
    sat = lambda C, d: min(1.0, max(0.0, (C - d) / (1.34 * hb)))
    return dict(Sa=sat(Ca, dA), Sv=sat(Cv, 0.12), Cv=Cv, R=R, Qeff=Qeff, deficit=deficit)

def main():
    cases = json.load(open(os.path.join(HERE, 'crosscheck_cases.json')))
    worst = dict(TpK=0.0, TcK=0.0, Sa=0.0, Sv=0.0, Cv=0.0, hct=0.0, VprimeMl=0.0)
    rows = []
    for c in cases:
        p, s = c['p'], si_of(c['p'])
        Vblood = p['bloodVolumeMlPerKg'] * p['massKg']
        hct = (p['hctPatient'] * Vblood + p['primeHct'] * s['Vprime']) / (Vblood + s['Vprime'])
        hb = hct * p['mchcGPerDl']
        Tp, Tc = thermal(p, s, np.array(c['thermal']['t'], dtype=float))
        o = oxygen(p, s, hb)
        d = dict(TpK=float(np.max(np.abs(Tp - np.array(c['thermal']['Tp'])))),
                 TcK=float(np.max(np.abs(Tc - np.array(c['thermal']['Tc'])))),
                 Sa=abs(o['Sa'] - c['oxygen']['Sa']), Sv=abs(o['Sv'] - c['oxygen']['Sv']), Cv=abs(o['Cv'] - c['oxygen']['Cv']),
                 hct=abs(hct - c['prime']['hct']), VprimeMl=abs(s['Vprime'] - c['prime']['VprimeMl']))
        if o['deficit'] != c['oxygen']['deficit']:
            d['Sa'] = d['Sv'] = 1.0
        rows.append(dict(name=c['name'], **d))
        for k in worst: worst[k] = max(worst[k], d[k])
    limits = dict(TpK=1e-4, TcK=1e-4, Sa=1e-6, Sv=1e-6, Cv=1e-6, hct=1e-12, VprimeMl=1e-9)
    ok = all(worst[k] <= limits[k] for k in limits)
    out = dict(cases=len(cases), rows=rows, maxAbsDiff=worst, limits=limits, **{"pass": ok})
    idx = os.path.join(HERE, '..', 'index.html')
    if os.path.exists(idx):
        out['index_sha256'] = hashlib.sha256(open(idx, 'rb').read()).hexdigest()
    json.dump(out, open(os.path.join(HERE, 'validation.json'), 'w'), indent=1)
    print('crosscheck: %d cases; max |diff| ' % len(cases) + ', '.join('%s %.2e' % (k, v) for k, v in worst.items()))
    print('crosscheck: ' + ('PASS' if ok else 'FAIL'))
    sys.exit(0 if ok else 1)

if __name__ == '__main__':
    main()
