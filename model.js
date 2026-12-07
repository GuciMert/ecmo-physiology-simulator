/* Neonatal VV-ECMO simulator: engine.
   Pure functions over a parameter object p (registry units, see src/params.js).
   SI inside: W, K, kg, s, m3. Loaded by the page, by Node tests and by the
   experiment runner. No state, no DOM. */
(function (root) {
  'use strict';
  var P = (typeof require === 'function') ? require('./src/params.js') : root.ECMO_PARAMS;
  var INCH = 0.0254, MMHG = 133.322;

  function defaults() {
    var p = {};
    for (var k in P) p[k] = P[k].value;
    return p;
  }

  // ---- unit conversion and clamping ---------------------------------------
  function read(p) {
    var clamped = [], q = {};
    for (var k in P) {
      var v = (k in p && Number.isFinite(p[k])) ? p[k] : P[k].value;
      if (v < P[k].min) { v = P[k].min; clamped.push(k); }
      if (v > P[k].max) { v = P[k].max; clamped.push(k); }
      q[k] = v;
    }
    var rho = q.bloodRhoKgPerM3, c = q.bloodCpJPerKgK;
    var Q = q.pumpFlowMlPerKgMin * q.massKg * 1e-6 / 60;            // m3/s
    var prime = primeMl(q);
    var si = {
      massKg: q.massKg,
      Q: Q, mdot: Q * rho, c: c,
      GF: Q * q.gasToBloodRatio,                                      // m3/s, 1:1 by default
      CO: q.cardiacOutputMlPerKgMin * q.massKg * 1e-6 / 60,           // m3/s
      VO2: q.vo2MlPerKgMin * q.massKg,                                // mL O2/min
      metabolicW: q.metabolicKcalPerKgDay * q.massKg * 4184 / 86400,
      Cp: q.massKg * q.bodyCpJPerKgK,
      Cc: prime.total * 1e-6 * rho * c,
      patientUA: q.patientUA_WPerK,
      warmerOn: q.warmerOn >= 0.5, warmerMaxW: q.warmerMaxW, warmerSetC: q.warmerSetC,
      roomC: q.roomC, gasInC: q.gasInC, bathC: q.bathC, primeC: q.primeC,
      heOn: q.heOn >= 0.5, eps: q.heEffectiveness,
      UA: circuitUA(q),
      gasRho: q.gasRhoKgPerM3, gasCp: q.gasCpJPerKgK, L: q.latentHeatJPerKg,
      primeMl: prime,
      p: q, isSI: true
    };
    return { si: si, clamped: clamped };
  }

  // ---- geometry -----------------------------------------------------------
  function primeMl(q) {
    var id = q.tubingIdInch * INCH;
    var tubing = Math.PI * (id / 2) * (id / 2) * q.tubingLengthM * 1e6;
    var r = { tubing: tubing, oxygenator: q.oxygenatorPrimeMl, pump: q.pumpHeadPrimeMl,
      heatExchanger: q.heatExchangerPrimeMl, other: q.otherPrimeMl };
    r.total = r.tubing + r.oxygenator + r.pump + r.heatExchanger + r.other;
    return r;
  }

  // Loss to the room: outer film (h) in series with the PVC wall for tubing;
  // film only for housings (wall of a housing is thin plastic, neglected).
  function uaTube(idM, wallM, lengthM, h, k) {
    var od = idM + 2 * wallM;
    var Ao = Math.PI * od * lengthM, Am = Math.PI * (idM + wallM) * lengthM;
    return lengthM > 0 ? 1 / (1 / (h * Ao) + wallM / (k * Am)) : 0;
  }
  function circuitUA(q, adult) {
    var h = q.hExtWPerM2K, k = q.pvcKWPerMK;
    var tubing = adult
      ? uaTube(q.adultTubingIdInch * INCH, q.adultTubingWallM, q.adultTubingLengthM, h, k)
      : uaTube(q.tubingIdInch * INCH, q.tubingWallM, q.tubingLengthM, h, k);
    var housings = adult ? h * (q.adultOxygenatorAreaM2 + q.adultPumpHeadAreaM2)
                         : h * (q.oxygenatorAreaM2 + q.pumpHeadAreaM2);
    var total = (tubing + housings) * (adult ? q.adultUAFitFactor : 1);
    return { tubing: tubing, oxygenator: housings, total: total };
  }

  // ---- sweep gas ----------------------------------------------------------
  function satVapourDensity(TC) {
    var psat = 610.94 * Math.exp(17.625 * TC / (TC + 243.04));        // Pa (Magnus)
    return psat * 0.018015 / (8.314 * (TC + 273.15));                  // kg/m3
  }
  // Dry gas in at gasInC, saturated out at blood temperature: sensible + latent.
  function gasHeatLossW(TcC, p) {
    var si = p.isSI ? p : read(p).si;
    if (si.GF <= 0) return 0;
    return si.GF * (si.gasRho * si.gasCp * (TcC - si.gasInC) + satVapourDensity(TcC) * si.L);
  }

  // ---- two-node energy balance -------------------------------------------
  function thermalRates(s, p) {
    var si = p.isSI ? p : read(p).si;
    var W = {};
    W.met = si.metabolicW;
    W.env = si.patientUA * (s.Tp - si.roomC);
    W.warmer = si.warmerOn ? Math.min(si.warmerMaxW, Math.max(0, si.warmerMaxW * (si.warmerSetC - s.Tp) / si.p.warmerBandK)) : 0;
    W.exch = si.mdot * si.c * (s.Tc - s.Tp);                           // into the patient
    W.room = si.UA.total * (s.Tc - si.roomC);
    W.gas = si.GF > 0 ? si.GF * (si.gasRho * si.gasCp * (s.Tc - si.gasInC) + satVapourDensity(s.Tc) * si.L) : 0;
    W.he = si.heOn ? si.eps * si.mdot * si.c * (si.bathC - s.Tc) : 0;
    return {
      dTp: (W.met - W.env + W.warmer + W.exch) / si.Cp,
      dTc: (-W.exch - W.room - W.gas + W.he) / si.Cc,
      W: W
    };
  }

  function thermalStep(s, si, dt) {
    var k1 = thermalRates(s, si);
    var k2 = thermalRates({ Tp: s.Tp + 0.5 * dt * k1.dTp, Tc: s.Tc + 0.5 * dt * k1.dTc }, si);
    var k3 = thermalRates({ Tp: s.Tp + 0.5 * dt * k2.dTp, Tc: s.Tc + 0.5 * dt * k2.dTc }, si);
    var k4 = thermalRates({ Tp: s.Tp + dt * k3.dTp, Tc: s.Tc + dt * k3.dTc }, si);
    return { Tp: s.Tp + dt / 6 * (k1.dTp + 2 * k2.dTp + 2 * k3.dTp + k4.dTp),
             Tc: s.Tc + dt / 6 * (k1.dTc + 2 * k2.dTc + 2 * k3.dTc + k4.dTc) };
  }

  // opts: {hours, dt, events:[{t, set:{key:value}}], s0:{Tp,Tc}}
  function thermalRun(p, opts) {
    var hours = opts.hours || 2, dt = opts.dt || 1;
    var q = Object.assign({}, p), si = read(q).si;
    var s = opts.s0 ? { Tp: opts.s0.Tp, Tc: opts.s0.Tc } : { Tp: 37, Tc: si.primeC };
    var events = (opts.events || []).slice().sort(function (a, b) { return a.t - b.t; }), ev = 0;
    var n = Math.round(hours * 3600 / dt);
    var out = { t: [0], Tp: [s.Tp], Tc: [s.Tc], W: [thermalRates(s, si).W] };
    for (var i = 1; i <= n; i++) {
      var t = i * dt;
      while (ev < events.length && events[ev].t <= t - dt) { Object.assign(q, events[ev].set); si = read(q).si; ev++; }
      s = thermalStep(s, si, dt);
      out.t.push(t); out.Tp.push(s.Tp); out.Tc.push(s.Tc); out.W.push(thermalRates(s, si).W);
    }
    return out;
  }

  // Newton on the two rates with a numeric Jacobian and backtracking; the
  // warmer controller has kinks, so a failed Newton falls back to integrating
  // the transient until the rates vanish.
  function thermalSteady(p) {
    var si = p.isSI ? p : read(p).si;
    var norm = function (x) { var f = thermalRates({ Tp: x[0], Tc: x[1] }, si); return Math.abs(f.dTp) + Math.abs(f.dTc); };
    var x = [37, si.bathC], best = x.slice(), bestN = norm(x);
    for (var it = 0; it < 60; it++) {
      var f = thermalRates({ Tp: x[0], Tc: x[1] }, si), F = [f.dTp, f.dTc], n0 = Math.abs(F[0]) + Math.abs(F[1]);
      if (n0 < 1e-13) break;
      var e = 1e-5, J = [[0, 0], [0, 0]];
      for (var j = 0; j < 2; j++) {
        var y = x.slice(); y[j] += e;
        var g = thermalRates({ Tp: y[0], Tc: y[1] }, si);
        J[0][j] = (g.dTp - F[0]) / e; J[1][j] = (g.dTc - F[1]) / e;
      }
      var det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
      if (!det) break;
      var dx0 = (F[0] * J[1][1] - F[1] * J[0][1]) / det, dx1 = (J[0][0] * F[1] - J[1][0] * F[0]) / det;
      var lam = 1, moved = false;
      for (var k = 0; k < 30; k++) {
        var cand = [x[0] - lam * dx0, x[1] - lam * dx1];
        if (norm(cand) < n0) { x = cand; moved = true; break; }
        lam *= 0.5;
      }
      if (!moved) break;
      if (norm(x) < bestN) { best = x.slice(); bestN = norm(x); }
    }
    if (bestN > 1e-10) {                       // fall back: integrate to rest
      var s = { Tp: best[0], Tc: best[1] }, dt = 2;
      for (var t = 0; t < 48 * 3600; t += dt) { s = thermalStep(s, si, dt); }
      best = [s.Tp, s.Tc];
    }
    var r = thermalRates({ Tp: best[0], Tc: best[1] }, si);
    return { Tp: best[0], Tc: best[1], W: r.W };
  }

  // Mojoli et al. 2015, experiment A: circuit only, held at Tset by the heat
  // exchanger. At steady state the exchanger supplies the room and gas losses.
  function mojoliSweep(p, opts) {
    var q = Object.assign({}, p);
    if (!(opts && opts.fitted)) q.adultUAFitFactor = 1;
    var rd = read(q), si = rd.si, UA = circuitUA(si.p, true).total, rows = [];
    [1, 3, 5].forEach(function (BF) {
      [0, 5, 10].forEach(function (GF) {
        [36, 37, 38, 39].forEach(function (Tset) {
          var gf = GF * 1e-3 / 60;
          var gas = gf > 0 ? gf * (si.gasRho * si.gasCp * (Tset - si.gasInC) + satVapourDensity(Tset) * si.L) : 0;
          rows.push({ BF: BF, GF: GF, Tset: Tset, heW: UA * (Tset - si.p.adultRoomC) + gas, roomW: UA * (Tset - si.p.adultRoomC), gasW: gas });
        });
      });
    });
    return rows;
  }


  // ---- oxygen transport and recirculation ---------------------------------
  function o2Content(sat, po2MmHg, hbGPerDl) { return 1.34 * hbGPerDl * sat + 0.003 * po2MmHg; }   // mL/dL
  var PO2_VEN = 40, PO2_ART = 100;

  // Steady-state Fick balance of the patient with a VV circuit and a
  // double-lumen cannula. All flows in L/min, contents in mL/dL inside.
  function oxygen(p, opts) {
    var si = p.isSI ? p : read(p).si, q = si.p;
    var hb = (opts && Number.isFinite(opts.hbGPerDl)) ? opts.hbGPerDl : prime(si).hbGPerDl;
    var Q = si.Q * 6e4, CO = si.CO * 6e4, k = si.VO2 / (10 * CO);          // k: mL/dL extracted per pass
    var R = Q > 0 ? Math.min(0.95, q.recircFraction * q.pumpFlowMlPerKgMin / q.recircQrefMlPerKgMin) : 0;
    var Qeff = Math.min(Q * (1 - R), CO), capped = Q > 0 && Qeff >= CO;
    var a = Qeff / CO, f = q.lungFraction;
    var CoutFull = o2Content(1.0, q.outletPo2MmHg, hb), Csat = o2Content(0.98, PO2_ART, hb);
    var dCrated = o2Content(q.outletSat, PO2_ART, 12) - o2Content(0.75, PO2_VEN, 12);
    var maxTransfer = q.ratedFlowLPerMin * 10 * dCrated;                        // mL O2/min
    var state = {};
    function arterial(Cv) {                     // Ca as a function of Cv, with the rated-flow cap
      var Cin = R * CoutFull + (1 - R) * Cv, Cout = CoutFull, transfer = 0, rated = false;
      if (Q > 0) {
        transfer = Q * 10 * (CoutFull - Cin);
        if (transfer > maxTransfer) {                 // C_in = R C_out + (1-R) C_v with C_out = C_in + T/(10 Q)
          transfer = maxTransfer; rated = true;
          Cin = Cv + R * transfer / (10 * Q * (1 - R));
        }
        Cout = Cin + transfer / (Q * 10);
      }
      var Cpa = a * Cout + (1 - a) * Cv;
      state = { Cin: Cin, Cout: Cout, Cpa: Cpa, transfer: transfer, rated: rated };
      return (1 - f) * Cpa + f * Csat;
    }
    var g = function (Cv) { return arterial(Cv) - k - Cv; };
    var lo = 0, hi = Math.max(CoutFull, Csat), Cv, deficit = false;
    if (g(lo) < 0) { Cv = 0; deficit = true; }
    else {
      for (var i = 0; i < 200; i++) { var mid = 0.5 * (lo + hi); if (g(mid) > 0) lo = mid; else hi = mid; }
      Cv = 0.5 * (lo + hi);
    }
    var Ca = arterial(Cv);
    var dVen = 0.003 * PO2_VEN, dOut = 0.003 * q.outletPo2MmHg;
    var dIn = R * dOut + (1 - R) * dVen, dPa = a * dOut + (1 - a) * dVen, dA = (1 - f) * dPa + f * 0.003 * PO2_ART;
    var sat = function (C, d) { return Math.min(1, Math.max(0, (C - d) / (1.34 * hb))); };
    return { Q: Q, CO: CO, hbGPerDl: hb, R: R, Qeff: Qeff, capped: capped, rated: state.rated, deficit: deficit,
      Cv: Cv, Cin: state.Cin, Cout: state.Cout, Cpa: state.Cpa, Ca: Ca,
      Sv: sat(Cv, dVen), Spre: sat(state.Cin, dIn), Spost: sat(state.Cout, dOut), Sa: sat(Ca, dA),
      transferMlPerMin: state.transfer, DO2MlPerMin: CO * 10 * Ca, VO2MlPerMin: si.VO2 };
  }

  // Linear closed form for the uncapped case: oracle for the bisection.
  function oxygenClosedForm(p) {
    var si = read(p).si, q = si.p, hb = prime(si).hbGPerDl;
    var Q = si.Q * 6e4, CO = si.CO * 6e4, k = si.VO2 / (10 * CO);
    var R = Q > 0 ? Math.min(0.95, q.recircFraction * q.pumpFlowMlPerKgMin / q.recircQrefMlPerKgMin) : 0;
    var a = Math.min(Q * (1 - R), CO) / CO, f = q.lungFraction;
    var Cout = o2Content(1.0, q.outletPo2MmHg, hb), Csat = o2Content(0.98, PO2_ART, hb);
    return ((1 - f) * a * Cout + f * Csat - k) / (1 - (1 - f) * (1 - a));
  }


  // ---- prime, haemodilution and circuit pressures ---------------------------
  function mixHct(hctPatient, VbloodMl, hctPrime, VprimeMl) {
    return (hctPatient * VbloodMl + hctPrime * VprimeMl) / (VbloodMl + VprimeMl);
  }
  function prime(p) {
    var si = p.isSI ? p : read(p).si, q = si.p;
    var Vblood = q.bloodVolumeMlPerKg * q.massKg, Vprime = si.primeMl.total;
    var hct = mixHct(q.hctPatient, Vblood, q.primeHct, Vprime);
    return { VprimeMl: Vprime, VbloodMl: Vblood, ratio: Vprime / Vblood, components: si.primeMl,
      hct: hct, hbGPerDl: hct * q.mchcGPerDl,
      hctAfter: { crystalloid: mixHct(q.hctPatient, Vblood, 0, Vprime), blood: mixHct(q.hctPatient, Vblood, 0.35, Vprime) } };
  }

  // ELSO II.J: flow through 1 m at 100 mmHg; resistance scales with 1/ID^4
  // between the tabulated sizes (laminar scaling, interpolated in log space).
  var ELSO_TUBING = [[0.1875, 1.2], [0.25, 2.5], [0.375, 5], [0.5, 10]];
  function tubingResistance(idInch) {                       // mmHg per (L/min) per m
    var t = ELSO_TUBING, i;
    for (i = 0; i < t.length; i++) if (Math.abs(t[i][0] - idInch) < 1e-9) return 100 / t[i][1];
    for (i = 0; i < t.length - 1; i++) if (idInch > t[i][0] && idInch < t[i + 1][0]) {
      var x0 = Math.log(t[i][0]), x1 = Math.log(t[i + 1][0]), y0 = Math.log(100 / t[i][1]), y1 = Math.log(100 / t[i + 1][1]);
      return Math.exp(y0 + (y1 - y0) * (Math.log(idInch) - x0) / (x1 - x0));
    }
    var e = idInch <= t[0][0] ? t[0] : t[t.length - 1];
    return 100 / e[1] * Math.pow(e[0] / idInch, 4);
  }
  function circuitPressures(p, QLPerMin) {
    var si = p.isSI ? p : read(p).si, q = si.p;
    var rt = tubingResistance(q.tubingIdInch) * q.tubingLengthM / 2;
    var drain = q.rapMmHg - (100 * QLPerMin / q.cannulaFlowAt100MmHgLPerMin + rt * QLPerMin);
    var ret = 100 * QLPerMin / q.returnFlowAt100MmHgLPerMin + rt * QLPerMin + q.oxygenatorDropMmHgPerLPerMin * QLPerMin;
    return { drainMmHg: drain, returnMmHg: ret, tubingDropMmHg: 2 * rt * QLPerMin,
      overSuction: drain < q.suctionLimitMmHg, overOutlet: ret > q.outletLimitMmHg, overCannulaRange: QLPerMin > q.cannulaMaxFlowLPerMin };
  }
  // Limits on pump flow, checked in this order: the registry search range, the
  // cannula's measured flow range, drainage suction, return pressure.
  function flowLimit(q, QLPerMin) {
    var si = read(q).si, cap = si.p.massKg * P.pumpFlowMlPerKgMin.max / 1000;
    if (QLPerMin > cap + 1e-9) return 'range';
    var c = circuitPressures(si, QLPerMin);
    if (c.overCannulaRange) return 'cannula';
    if (c.overSuction) return 'drainage';
    if (c.overOutlet) return 'return';
    return null;
  }
  // Largest pump flow before any limit binds, and the limit that stops it.
  function maxFlow(p) {
    var Q = 0, step = 0.01, why = flowLimit(p, step);
    while (!why) { Q += step; why = flowLimit(p, Q + step); }
    return { QLPerMin: Q, limit: why };
  }
  function flowForTarget(p, target) {
    var mass = read(p).si.p.massKg, best = -1, step = 0.01;
    for (var Q = step; ; Q += step) {
      var lim = flowLimit(p, Q);
      if (lim) return { QLPerMin: Q - step, reachable: false, limit: lim };
      var o = oxygen(Object.assign({}, p, { pumpFlowMlPerKgMin: Q * 1000 / mass }));
      if (o.Sa >= target - 1e-9) return { QLPerMin: Q, reachable: true, limit: 'none' };
      if (o.rated) return { QLPerMin: Q, reachable: false, limit: 'rated' };
      if (o.capped) return { QLPerMin: Q, reachable: false, limit: 'cardiacOutput' };
      if (o.Sa < best - 1e-9) return { QLPerMin: Q - step, reachable: false, limit: 'recirculation' };
      best = o.Sa;
    }
  }

  // ---- scenarios, headline, uncertainty, self-tests, golden -----------------
  var SCENARIOS = [
    { id: 'heOff', name: 'Heat exchanger off', hours: 2,
      sentence: 'The water bath is switched off while the pump, sweep gas and warmer keep running.',
      set: { heOn: 0 } },
    { id: 'batteryBathOff', name: 'Power failure on battery', hours: 1,
      sentence: 'Mains power is lost; the pump runs on battery, the water bath and the radiant warmer are off, as ELSO advises for battery operation.',
      set: { heOn: 0, warmerOn: 0 } },
    { id: 'coldPrime', name: 'Connection with an unwarmed prime', hours: 1,
      sentence: 'The circuit is connected with its prime at room temperature instead of being warmed by the water bath first.',
      set: { primeC: 22 } },
    { id: 'crystalloidVsBlood', name: 'Crystalloid prime', hours: 2,
      sentence: 'The circuit is primed with crystalloid only; no red cells are added.',
      set: { primeHct: 0 } },
    { id: 'malposition', name: 'Malpositioned cannula', hours: 2,
      sentence: 'The double-lumen cannula has rotated or moved; recirculation rises to the CFD malposition value.',
      set: { recircFraction: 0.42 } },
    { id: 'lowPrime', name: 'Low-prime circuit', hours: 2,
      sentence: 'Shorter 3/16 inch tubing, the neonatal oxygenator and a small pump head bring the prime down to about a third of the blood volume.',
      set: { tubingIdInch: 0.1875, tubingLengthM: 2.5, oxygenatorPrimeMl: 38, pumpHeadPrimeMl: 20, otherPrimeMl: 10 } }
  ];
  function applyScenario(p, sc) { return Object.assign({}, p, sc.set); }

  function headline(p) {
    var off = Object.assign({}, p, { heOn: 0 }), s0 = thermalSteady(Object.assign({}, p, { heOn: 1 }));
    var r = thermalRun(off, { hours: 1, dt: 5, s0: { Tp: s0.Tp, Tc: s0.Tc } });
    var pr = prime(p), o = oxygen(p), st = thermalSteady(p);
    return { coolRateKPerH: r.Tp[0] - r.Tp[r.Tp.length - 1], Sa: o.Sa, hctCrystalloid: pr.hctAfter.crystalloid,
      hctBlood: pr.hctAfter.blood, TpSteady: st.Tp, TcSteady: st.Tc, heW: st.W.he, primeRatio: pr.ratio };
  }

  // Latin hypercube over the registry keys tagged uq, seeded (mulberry32).
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function percentile(sorted, f) {
    var i = f * (sorted.length - 1), lo = Math.floor(i), hi = Math.ceil(i);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
  }
  function uncertainty(p, n, seed) {
    n = n || 400; var rnd = mulberry32(seed || 1);
    var keys = Object.keys(P).filter(function (k) { return P[k].uq; });
    var inputs = keys.map(function (k) { return { key: k, min: P[k].min, max: P[k].max }; });
    var strata = keys.map(function () {
      var idx = []; for (var i = 0; i < n; i++) idx.push(i);
      for (var j = n - 1; j > 0; j--) { var r = Math.floor(rnd() * (j + 1)); var t = idx[j]; idx[j] = idx[r]; idx[r] = t; }
      return idx;
    });
    var out = { coolRateKPerH: [], Sa: [], hctCrystalloid: [], TpSteady: [] };
    for (var i = 0; i < n; i++) {
      var q = Object.assign({}, p);
      keys.forEach(function (k, j) {              // a key the user set stays at that value
        var v = P[k].min + (P[k].max - P[k].min) * (strata[j][i] + rnd()) / n;
        if (!(k in p) || p[k] === P[k].value) q[k] = v;
      });
      var h = headline(q);
      out.coolRateKPerH.push(h.coolRateKPerH); out.Sa.push(h.Sa); out.hctCrystalloid.push(h.hctCrystalloid); out.TpSteady.push(h.TpSteady);
    }
    var res = {};
    Object.keys(out).forEach(function (k) {
      var v = out[k].slice().sort(function (a, b) { return a - b; });
      res[k] = { p5: percentile(v, 0.05), p50: percentile(v, 0.5), p95: percentile(v, 0.95), min: v[0], max: v[v.length - 1] };
    });
    return { n: n, seed: seed || 1, inputs: inputs, outputs: res };
  }

  // The checks the Node tests make, as rows the page can display.
  function selfTests() {
    var rows = [];
    function row(id, name, got, expected, tol, note) {
      var diff = Math.abs(got - expected);
      rows.push({ id: id, name: name, got: got, expected: expected, diff: diff, tol: tol, pass: diff <= tol, note: note });
    }
    var p = defaults();
    row('vapour_37', 'Saturated water vapour density at 37 °C', satVapourDensity(37) * 1000, 43.9, 0.9, 'g/m³; Magnus formula against the steam-table value');
    row('gas_off', 'No sweep gas, no gas heat loss', gasHeatLossW(37, Object.assign({}, p, { gasToBloodRatio: 0 })), 0, 0, 'W');
    var q = Object.assign({}, p, { pumpFlowMlPerKgMin: 0, warmerOn: 0, gasToBloodRatio: 0, heOn: 0 });
    var si = read(q).si, Tinf = si.roomC + si.metabolicW / si.patientUA;
    var exact = Tinf + (37 - Tinf) * Math.exp(-si.patientUA * 3600 / si.Cp);
    var r1 = thermalRun(q, { hours: 1, dt: 1 });
    row('single_node', 'Patient alone, 1 h: RK4 against the exponential solution', r1.Tp[r1.Tp.length - 1], exact, 1e-6 * exact, '°C');
    var st = thermalSteady(p), rs = thermalRates({ Tp: st.Tp, Tc: st.Tc }, p);
    row('steady_residual', 'Two-node steady state: residual of both rates', Math.abs(rs.dTp) + Math.abs(rs.dTc), 0, 1e-9, 'K/s, Newton');
    var worst = 0;
    for (var bb = 30; bb <= 40; bb += 1) [0, 1].forEach(function (w) {
      var qq = Object.assign({}, p, { bathC: bb, warmerOn: w }), ss = thermalSteady(qq), rr = thermalRates({ Tp: ss.Tp, Tc: ss.Tc }, qq);
      worst = Math.max(worst, Math.abs(rr.dTp) + Math.abs(rr.dTc));
    });
    row('steady_sweep', 'Steady-state solver converges across the warmer controller\'s kinks', worst, 0, 1e-9, 'K/s worst residual, bath 30–40 °C, warmer on and off');
    var r12 = thermalRun(p, { hours: 12, dt: 2 });
    row('run_vs_steady', 'Transient after 12 h reaches the steady state', r12.Tp[r12.Tp.length - 1], st.Tp, 1e-4, '°C patient');
    var qo = Object.assign({}, p, { heOn: 0 }), so = read(qo).si, r2 = thermalRun(qo, { hours: 2, dt: 1 }), integ = 0;
    var net = function (w) { return w.met - w.env + w.warmer - w.room - w.gas + w.he; };
    for (var i = 1; i < r2.t.length; i++) integ += 0.5 * (net(r2.W[i - 1]) + net(r2.W[i])) * (r2.t[i] - r2.t[i - 1]);
    var stored = so.Cp * (r2.Tp[r2.Tp.length - 1] - r2.Tp[0]) + so.Cc * (r2.Tc[r2.Tc.length - 1] - r2.Tc[0]);
    row('energy', 'Energy conservation over 2 h', stored, integ, 1e-3 * Math.abs(integ), 'J stored against integrated net power');
    var qs = Object.assign({}, q, { bodyCpJPerKgK: 2440, patientUA_WPerK: 2.0 }), ss = read(qs).si, Ti2 = ss.roomC + ss.metabolicW / ss.patientUA;
    var ex = function (t) { return Ti2 + (37 - Ti2) * Math.exp(-ss.patientUA * t / ss.Cp); };
    var e48 = Math.abs(thermalRun(qs, { hours: 2, dt: 48 }).Tp.slice(-1)[0] - ex(7200)), e24 = Math.abs(thermalRun(qs, { hours: 2, dt: 24 }).Tp.slice(-1)[0] - ex(7200));
    row('rk4_order', 'Observed order of the time integration', Math.log2(e48 / e24), 4, 0.5, 'error ratio for dt 48 s and 24 s');
    row('pump_stopped', 'Pump stopped: no patient–circuit exchange', thermalRates({ Tp: 37, Tc: 37 }, Object.assign({}, p, { pumpFlowMlPerKgMin: 0 })).W.exch, 0, 0, 'W');
    row('bath_clamped', 'Water bath setting of 45 °C is clamped to the registry maximum', read(Object.assign({}, p, { bathC: 45 })).si.bathC, 40, 0, '°C');
    var mj = mojoliSweep(p), spread = 0;
    [0, 5, 10].forEach(function (GF) { [36, 37, 38, 39].forEach(function (Ts) {
      var v = mj.filter(function (r) { return r.GF === GF && r.Tset === Ts; }).map(function (r) { return r.heW; });
      spread = Math.max(spread, (Math.max.apply(null, v) - Math.min.apply(null, v)) / (v.reduce(function (a, b) { return a + b; }) / v.length));
    }); });
    row('mojoli_bf', 'Mojoli sweep: heat loss independent of blood flow', spread, 0, 0.01, 'relative spread over BF');
    var at = function (GF, Ts) { return mj.filter(function (r) { return r.BF === 3 && r.GF === GF && r.Tset === Ts; })[0].heW; };
    row('mojoli_gf', 'Mojoli sweep: heat loss rises with gas flow', (at(10, 37) > at(5, 37) && at(5, 37) > at(0, 37)) ? 1 : 0, 1, 0, '1 = monotone');
    var pf = Object.assign({}, p, { recircFraction: 0.3 }), of = oxygen(pf);
    row('fick', 'Recirculation identity R = (Spre − Sv)/(Spost − Sv)', (of.Spre - of.Sv) / (of.Spost - of.Sv), of.R, 1e-9, 'fraction');
    row('closed_form', 'Fick balance: bisection against the closed form', oxygen(p).Cv, oxygenClosedForm(p), 1e-9, 'mL/dL venous content');
    var oc = oxygen(p), CO = read(p).si.CO * 6e4;
    row('ra_mix', 'Right-atrial mixing is flow-weighted', oc.Cpa, (oc.Qeff * oc.Cout + (CO - oc.Qeff) * oc.Cv) / CO, 1e-12, 'mL/dL');
    var qc = Object.assign({}, p, { recircFraction: 0, cardiacOutputMlPerKgMin: 150, pumpFlowMlPerKgMin: 200 });
    row('qeff_cap', 'Effective flow cannot exceed cardiac output', oxygen(qc).Qeff, read(qc).si.CO * 6e4, 1e-12, 'L/min');
    row('o2_lung', 'With a normal lung the arterial saturation is 0.98', oxygen(Object.assign({}, p, { lungFraction: 1 })).Sa, 0.98, 1e-9, 'fraction');
    var pr = prime(Object.assign({}, p, { primeHct: 0.35 }));
    row('rbc_mass', 'Red-cell mass is conserved at connection', pr.hct * (pr.VbloodMl + pr.VprimeMl), p.hctPatient * pr.VbloodMl + 0.35 * pr.VprimeMl, 1e-12, 'mL red cells');
    row('elso_quarter', 'ELSO tubing table: 1 m of ¼″ passes 2.5 L/min at 100 mmHg', 100 / tubingResistance(0.25), 2.5, 1e-9, 'L/min');
    row('elso_3_16', 'ELSO tubing table: 1 m of 3/16″ passes 1.2 L/min at 100 mmHg', 100 / tubingResistance(0.1875), 1.2, 1e-9, 'L/min');
    row('suction', 'Drainage pressure flagged beyond −300 mmHg', circuitPressures(p, 3.5 * p.cannulaFlowAt100MmHgLPerMin).overSuction ? 1 : 0, 1, 0, '1 = flagged');
    return rows;
  }

  function golden() {
    var p = defaults(), g = {};
    var h = headline(p); Object.keys(h).forEach(function (k) { g['headline.' + k] = h[k]; });
    var o = oxygen(p); ['R', 'Qeff', 'Sa', 'Sv', 'Spre', 'Ca', 'Cv', 'DO2MlPerMin', 'transferMlPerMin'].forEach(function (k) { g['oxygen.' + k] = o[k]; });
    var pr = prime(p); g['prime.VprimeMl'] = pr.VprimeMl; g['prime.hct'] = pr.hct; g['prime.hctCrystalloid'] = pr.hctAfter.crystalloid;
    var st = thermalSteady(p); g['steady.Tp'] = st.Tp; g['steady.Tc'] = st.Tc; g['steady.heW'] = st.W.he; g['steady.roomW'] = st.W.room; g['steady.gasW'] = st.W.gas;
    SCENARIOS.forEach(function (sc) {
      var q = applyScenario(p, sc), r = thermalRun(q, { hours: sc.hours, dt: 5 });
      g['scenario.' + sc.id + '.TpEnd'] = r.Tp[r.Tp.length - 1]; g['scenario.' + sc.id + '.TcEnd'] = r.Tc[r.Tc.length - 1];
      g['scenario.' + sc.id + '.Sa'] = oxygen(q).Sa; g['scenario.' + sc.id + '.hct'] = prime(q).hct;
    });
    var m = mojoliSweep(p); g['mojoli.mean'] = m.reduce(function (a, r) { return a + r.heW; }, 0) / m.length;
    return g;
  }

  var M = { PARAMS: P, defaults: defaults, read: read, primeMl: primeMl, circuitUA: circuitUA,
    satVapourDensity: satVapourDensity, gasHeatLossW: gasHeatLossW, thermalRates: thermalRates,
    thermalStep: thermalStep, thermalRun: thermalRun, thermalSteady: thermalSteady, mojoliSweep: mojoliSweep,
    o2Content: o2Content, oxygen: oxygen, oxygenClosedForm: oxygenClosedForm,
    mixHct: mixHct, prime: prime, tubingResistance: tubingResistance, circuitPressures: circuitPressures, flowLimit: flowLimit, maxFlow: maxFlow, flowForTarget: flowForTarget,
    SCENARIOS: SCENARIOS, applyScenario: applyScenario, headline: headline, uncertainty: uncertainty, selfTests: selfTests, golden: golden };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else root.ECMO = M;
})(typeof window !== 'undefined' ? window : this);
