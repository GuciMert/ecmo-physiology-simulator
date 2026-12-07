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
    W.warmer = si.warmerOn ? Math.min(si.warmerMaxW, Math.max(0, si.warmerMaxW * (si.warmerSetC - s.Tp))) : 0;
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

  // Newton on the two rates with a numeric Jacobian.
  function thermalSteady(p) {
    var si = read(p).si;
    var x = [37, si.bathC];
    for (var it = 0; it < 50; it++) {
      var f = thermalRates({ Tp: x[0], Tc: x[1] }, si), F = [f.dTp, f.dTc];
      if (Math.abs(F[0]) + Math.abs(F[1]) < 1e-14) break;
      var e = 1e-4, J = [[0, 0], [0, 0]];
      for (var j = 0; j < 2; j++) {
        var y = x.slice(); y[j] += e;
        var g = thermalRates({ Tp: y[0], Tc: y[1] }, si);
        J[0][j] = (g.dTp - F[0]) / e; J[1][j] = (g.dTc - F[1]) / e;
      }
      var det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
      if (!det) break;
      var dx0 = (F[0] * J[1][1] - F[1] * J[0][1]) / det, dx1 = (J[0][0] * F[1] - J[1][0] * F[0]) / det;
      x[0] -= dx0; x[1] -= dx1;
      if (Math.abs(dx0) + Math.abs(dx1) < 1e-10) break;
    }
    var r = thermalRates({ Tp: x[0], Tc: x[1] }, si);
    return { Tp: x[0], Tc: x[1], W: r.W };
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
    var R = Q > 0 ? Math.min(0.95, q.recircFraction * Q / q.recircQrefLPerMin) : 0;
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
        if (transfer > maxTransfer) { transfer = maxTransfer; rated = true; }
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
    var R = Q > 0 ? Math.min(0.95, q.recircFraction * Q / q.recircQrefLPerMin) : 0;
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
      overSuction: drain < q.suctionLimitMmHg, overOutlet: ret > q.outletLimitMmHg };
  }
  function flowForTarget(p, target) {
    var base = p.isSI ? p.p : p, q0 = read(base).si.p, qmax = 5 * q0.pumpFlowMlPerKgMin * q0.massKg / 1000;
    for (var Q = 0; Q <= qmax + 1e-9; Q += 0.01) {
      var q = Object.assign({}, base, { pumpFlowMlPerKgMin: Q * 1000 / q0.massKg });
      var o = oxygen(q), c = circuitPressures(q, Q);
      if (c.overSuction) return { QLPerMin: Q, reachable: false, limit: 'drainage' };
      if (c.overOutlet) return { QLPerMin: Q, reachable: false, limit: 'return' };
      if (o.Sa >= target - 1e-9) return { QLPerMin: Q, reachable: true, limit: 'none' };
      if (o.rated) return { QLPerMin: Q, reachable: false, limit: 'rated' };
      if (o.capped) return { QLPerMin: Q, reachable: false, limit: 'cardiacOutput' };
    }
    return { QLPerMin: qmax, reachable: false, limit: 'none' };
  }

  var M = { PARAMS: P, defaults: defaults, read: read, primeMl: primeMl, circuitUA: circuitUA,
    satVapourDensity: satVapourDensity, gasHeatLossW: gasHeatLossW, thermalRates: thermalRates,
    thermalStep: thermalStep, thermalRun: thermalRun, thermalSteady: thermalSteady, mojoliSweep: mojoliSweep,
    o2Content: o2Content, oxygen: oxygen, oxygenClosedForm: oxygenClosedForm,
    mixHct: mixHct, prime: prime, tubingResistance: tubingResistance, circuitPressures: circuitPressures, flowForTarget: flowForTarget };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else root.ECMO = M;
})(typeof window !== 'undefined' ? window : this);
