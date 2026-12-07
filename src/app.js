(function () {
  'use strict';
  var M = window.ECMO, P = M.PARAMS, VERSION = '1.1.0';
  var $ = function (id) { return document.getElementById(id); };
  var setText = function (id, s) { var e = $(id); if (e) e.textContent = s; };
  var fmt = function (x, d) { return Number.isFinite(x) ? x.toFixed(d) : '–'; };
  var pct = function (x, d) { return fmt(100 * x, d === undefined ? 1 : d); };
  var DT = 5;                                    // simulated seconds per step

  var state = { p: M.defaults(), scenario: null, hours: 2, run: null, t: 0, paused: false, speed: 180, events: [], out: null, uq: null, uqTimer: null };

  // ---- inputs ----------------------------------------------------------------
  var TEXT = ['massKg', 'pumpFlowMlPerKgMin', 'gasToBloodRatio', 'roomC', 'bathC', 'lungFraction'];
  var RANGE = ['massKg', 'pumpFlowMlPerKgMin', 'roomC', 'bathC'];   // text inputs that also have a slider, id + 'R'
  var TUBING = { '0.25': { tubingIdInch: 0.25, tubingLengthM: 3.75, oxygenatorPrimeMl: 81, pumpHeadPrimeMl: 32, otherPrimeMl: 20 },
                 '0.1875': { tubingIdInch: 0.1875, tubingLengthM: 2.5, oxygenatorPrimeMl: 38, pumpHeadPrimeMl: 20, otherPrimeMl: 10 } };
  function writeInputs() {
    var p = state.p;
    TEXT.forEach(function (k) { var e = $(k); e.value = String(+p[k].toFixed(4)); e.classList.remove('invalid'); });
    RANGE.forEach(function (k) { $(k + 'R').value = String(p[k]); });
    $('heOn').checked = p.heOn >= 0.5; $('warmerOn').checked = p.warmerOn >= 0.5;
    $('cannula').value = String(p.recircFraction); if ($('cannula').value === '') $('cannula').value = '0.15';
    $('tubing').value = String(p.tubingIdInch); if ($('tubing').value === '') $('tubing').value = '0.25';
    $('prime').value = String(p.primeHct); if ($('prime').value === '') $('prime').value = '0.35';
    $('inputMsg').textContent = '';
  }
  function onText(ev) {
    var e = ev.target, k = e.id, raw = e.value.trim();
    var v = raw === '' || /[.,].*[.,]|,\d{3}$/.test(raw) ? NaN : Number(raw.replace(',', '.'));   // "3,5" is 3.5; "1,000" and "1.000,5" are refused as ambiguous
    if (!Number.isFinite(v)) {
      e.classList.add('invalid');
      $('inputMsg').textContent = (raw === '' ? 'Empty value' : '"' + e.value + '" is not a number') + ' for ' + k + '; the last valid value (' + state.p[k] + ') is kept.';
      return;
    }
    e.classList.remove('invalid'); $('inputMsg').textContent = '';
    if ($(k + 'R')) $(k + 'R').value = String(v);
    state.p[k] = v; state.scenario = null; recompute(k + ' ' + v);
  }
  function onRange(ev) {
    var k = ev.target.id.slice(0, -1); $(k).value = ev.target.value; onText({ target: $(k) });
  }
  function onOther(ev) {
    var p = state.p, e = ev.target;
    p.heOn = $('heOn').checked ? 1 : 0; p.warmerOn = $('warmerOn').checked ? 1 : 0;
    p.recircFraction = Number($('cannula').value); p.primeHct = Number($('prime').value);
    Object.assign(p, TUBING[$('tubing').value]);
    var label = e.id === 'heOn' ? 'bath ' + (e.checked ? 'on' : 'off') : e.id === 'warmerOn' ? 'warmer ' + (e.checked ? 'on' : 'off') : e.id + ' changed';
    state.scenario = null; recompute(label);
  }

  // ---- scenarios ------------------------------------------------------------------
  function applyScenario(sc) {
    state.p = M.applyScenario(M.defaults(), sc); state.scenario = sc.id; state.hours = sc.hours;
    writeInputs(); recompute();
  }
  function buildScenarios() {
    var box = $('scenarios'), list = $('scenarioList');
    M.SCENARIOS.forEach(function (sc) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = sc.name; b.dataset.id = sc.id;
      b.addEventListener('click', function () { applyScenario(sc); });
      box.appendChild(b);
      var li = document.createElement('li');
      var strong = document.createElement('b'); strong.textContent = sc.name + '. ';
      li.appendChild(strong); li.appendChild(document.createTextNode(sc.sentence + ' '));
      var a = document.createElement('button'); a.type = 'button'; a.textContent = 'Apply'; a.addEventListener('click', function () { applyScenario(sc); });
      li.appendChild(a); list.appendChild(li);
    });
  }

  // ---- compute ------------------------------------------------------------------
  // Bath setting at which the patient holds 37 C, searched on the SI object so
  // that the registry clamp (40 C) does not hide a value above the ELSO limit.
  // NaN when even 60 C is not enough (pump stopped, say).
  function bathFor37(p) {
    var lo = 30, hi = 60, si = M.read(Object.assign({}, p, { heOn: 1 })).si;
    var tpAt = function (b) { si.bathC = b; return M.thermalSteady(si).Tp; };
    if (tpAt(hi) < 37) return NaN;
    for (var i = 0; i < 60; i++) { var mid = 0.5 * (lo + hi); if (tpAt(mid) < 37) lo = mid; else hi = mid; }
    return 0.5 * (lo + hi);
  }

  // Minutes until the patient drops below T on this run, or Infinity within 6 h.
  function minutesTo(p, s0, T) {
    var r = M.thermalRun(p, { hours: 6, dt: 30, s0: s0 });
    for (var i = 0; i < r.t.length; i++) if (r.Tp[i] < T) return r.t[i] / 60;
    return Infinity;
  }
  // change: a short label when an input changed during a run; the run then
  // continues from the present state and the moment is marked on the chart.
  function recompute(change) {
    var p = state.p, rd = M.read(p), si = rd.si, q = si.p;
    if (!state.scenario) state.hours = 2;
    // The run starts from the steady state before the event: bath on and, in a scenario, the warmer as it was before the failure.
    var pre = Object.assign({}, p, { heOn: 1 }); if (state.scenario) pre.warmerOn = M.defaults().warmerOn;
    var base = M.thermalSteady(pre);
    var s0 = { Tp: base.Tp, Tc: (q.primeC < q.bathC - 0.5) ? q.primeC : base.Tc };
    var now = s0;
    if (change && state.run && state.t > 0) {
      var r = state.run, i = Math.min(r.t.length - 1, Math.round(state.t / DT)), t0 = r.t[i];
      now = { Tp: r.Tp[i], Tc: r.Tc[i] };
      if (state.hours * 3600 - t0 < 1800) state.hours += 1;
      var f = M.thermalRun(p, { hours: state.hours - t0 / 3600, dt: DT, s0: now });
      state.run = { t: r.t.slice(0, i + 1).concat(f.t.slice(1).map(function (x) { return x + t0; })),
        Tp: r.Tp.slice(0, i + 1).concat(f.Tp.slice(1)), Tc: r.Tc.slice(0, i + 1).concat(f.Tc.slice(1)), W: r.W.slice(0, i + 1).concat(f.W.slice(1)) };
      var last = state.events[state.events.length - 1];   // a slider drag is one event, not thirty
      if (last && t0 - last.t < 300 && last.label.split(' ')[0] === change.split(' ')[0]) last.label = change; else state.events.push({ t: t0, label: change });
    } else {
      state.run = M.thermalRun(p, { hours: state.hours, dt: DT, s0: s0 });
      state.t = 0; state.events = [];
    }
    var st = M.thermalSteady(p), o = M.oxygen(p), pr = M.prime(p), cp = M.circuitPressures(p, si.Q * 6e4);
    var need = M.flowForTarget(p, q.satTarget), h = M.headline(p);
    var out = { si: si, q: q, st: st, o: o, pr: pr, cp: cp, need: need, h: h, clamped: rd.clamped };
    // alternatives
    out.bathNeeded = bathFor37(p);
    // With a servo warmer the patient temperature barely moves; the warmer power the alternative saves is the result.
    out.shortM = Math.max(P.tubingLengthM.min, q.tubingLengthM / 2); out.stShort = M.thermalSteady(Object.assign({}, p, { tubingLengthM: out.shortM }));
    out.insulH = Math.max(P.hExtWPerM2K.min, q.hExtWPerM2K / 2); out.stInsul = M.thermalSteady(Object.assign({}, p, { hExtWPerM2K: out.insulH }));
    out.stGas = M.thermalSteady(Object.assign({}, p, { gasToBloodRatio: q.gasToBloodRatio / 2 })); out.gasGainW = st.W.gas - out.stGas.W.gas;
    var both = M.thermalRun(Object.assign({}, p, { heOn: 0, warmerOn: 0 }), { hours: 1, dt: DT, s0: s0 });
    out.coolBoth = both.Tp[0] - both.Tp[both.Tp.length - 1];
    out.to36 = minutesTo(Object.assign({}, p, { heOn: 0 }), now, 36); out.to36Both = minutesTo(Object.assign({}, p, { heOn: 0, warmerOn: 0 }), now, 36);
    var mf = M.maxFlow(p); out.qMax = mf.QLPerMin; out.qMaxWhy = mf.limit; out.saAtQmax = M.oxygen(Object.assign({}, p, { pumpFlowMlPerKgMin: out.qMax * 1000 / q.massKg })).Sa;
    out.saRepo = M.oxygen(Object.assign({}, p, { recircFraction: 0.15 })).Sa;
    out.saHct = M.oxygen(p, { hbGPerDl: q.hctPatient * q.mchcGPerDl }).Sa;
    var pc = Object.assign({}, p, { primeHct: 0 }), pb = Object.assign({}, p, { primeHct: 0.35 });
    out.crys = { hct: M.prime(pc).hct, o: M.oxygen(pc) }; out.blood = { hct: M.prime(pb).hct, o: M.oxygen(pb) };
    var pl = Object.assign({}, p, TUBING['0.1875'], { primeHct: 0 }), pq = Object.assign({}, p, TUBING['0.25']);
    out.low = { prime: M.prime(pl), cp: M.circuitPressures(pl, si.Q * 6e4), cpQuarter: M.circuitPressures(pq, si.Q * 6e4) };
    state.out = out;
    render();
    clearTimeout(state.uqTimer);
    state.uqTimer = setTimeout(function () { state.uq = M.uncertainty(state.p, 400, 1); renderUq(); }, 250);
  }

  // ---- render ------------------------------------------------------------------
  function flag(id, cls, text) { var e = $(id); e.className = 'flag' + (cls ? ' ' + cls : ''); e.textContent = text || ''; }
  function render() {
    var out = state.out, q = out.q, si = out.si, st = out.st, o = out.o, pr = out.pr, cp = out.cp, h = out.h;
    var Q = si.Q * 6e4 * 1000, CO = si.CO * 6e4 * 1000;
    // static circuit labels
    setText('lblMass', fmt(q.massKg, 1)); setText('lblQ', fmt(Q, 0)); setText('lblCO', fmt(CO, 0));
    setText('lblGF', fmt(si.GF * 6e4, 2)); setText('lblBath', q.heOn >= 0.5 ? fmt(q.bathC, 1) : 'off');
    setText('lblSa', pct(o.Sa)); setText('lblSv', pct(o.Sv)); setText('lblHct', pct(pr.hct)); setText('lblR', pct(o.R, 0));
    // answer panel
    var target = q.satTarget;
    var lead = (st.Tp >= 36.5 ? 'The neonate holds ' + fmt(st.Tp, 1) + ' °C' : 'The neonate settles at ' + fmt(st.Tp, 1) + ' °C') +
      (q.heOn >= 0.5 ? ' with the water bath at ' + fmt(q.bathC, 1) + ' °C' : ' with the heat exchanger off') +
      (st.W.exch < -0.5 ? '; the circuit takes ' + fmt(-st.W.exch, 1) + ' W from the patient' : st.W.exch > 0.5 ? '; the circuit gives the patient ' + fmt(st.W.exch, 1) + ' W' : '') +
      (q.warmerOn >= 0.5 && st.W.warmer > 0.5 ? ' and the warmer supplies ' + fmt(st.W.warmer, 1) + ' W' + (st.W.warmer >= q.warmerMaxW - 1e-6 ? ', its full power' : '') : '') + '. ' +
      'Arterial saturation is ' + pct(o.Sa, 0) + ' % at ' + pct(o.R, 0) + ' % recirculation' + (o.Sa >= target ? ', above' : ', below') + ' the ' + pct(target, 0) + ' % target' +
      (o.deficit ? '; oxygen delivery cannot meet consumption' : '') + '. The prime is ' + fmt(pr.ratio, 2) + ' times the blood volume.';
    setText('leadSentence', lead);
    setText('hCool', fmt(h.coolRateKPerH, 2)); setText('hSa', pct(o.Sa)); setText('hHct', pct(h.hctCrystalloid));
    flag('hSaFlag', o.Sa >= target ? 'ok' : 'bad', o.Sa >= target ? 'target met' : 'target missed');
    setText('rRatio', fmt(pr.ratio, 2)); setText('rHeatRatio', fmt((st.W.room + st.W.gas) / si.metabolicW, 1));
    setText('rFlowRatio', fmt(Q / CO, 2)); setText('rTp', fmt(st.Tp, 1)); setText('rTc', fmt(st.Tc, 1));
    setText('rPdrain', fmt(cp.drainMmHg, 0)); setText('rPret', fmt(cp.returnMmHg, 0));
    flag('rPFlag', (cp.overSuction || cp.overOutlet) ? 'bad' : '', cp.overSuction ? 'beyond −300 mmHg' : cp.overOutlet ? 'beyond 400 mmHg' : '');
    setText('rDO2', fmt(o.DO2MlPerMin, 1)); setText('rVO2', fmt(o.VO2MlPerMin, 1));
    var mins = function (m) { return m === 0 ? 'now' : Number.isFinite(m) ? fmt(m, 0) + ' min' : '> 6 h'; };
    setText('rTo36', mins(out.to36)); setText('rTo36Both', mins(out.to36Both));
    setText('clampNote', out.clamped.length ? 'Clamped to the registry range: ' + out.clamped.map(function (k) { return k + ' → ' + q[k] + ' ' + P[k].unit; }).join('; ') : '');
    // scale
    var lossAt37 = si.UA.total * (37 - q.roomC) + M.gasHeatLossW(37, si);
    var areaC = Math.PI * (q.tubingIdInch * 0.0254 + 2 * q.tubingWallM) * q.tubingLengthM + q.oxygenatorAreaM2 + q.pumpHeadAreaM2;
    setText('sScaleRatio', fmt(pr.ratio, 2)); setText('sScaleHeat', fmt(lossAt37 / si.metabolicW, 1)); setText('sScaleFlow', fmt(Q / CO, 2));
    setText('tBlood', fmt(pr.VbloodMl, 0)); setText('tPrime', fmt(pr.VprimeMl, 0)); setText('tRatioV', fmt(pr.ratio, 2));
    setText('tMet', fmt(si.metabolicW, 1)); setText('tLoss', fmt(lossAt37, 1)); setText('tRatioW', fmt(lossAt37 / si.metabolicW, 1));
    setText('tCO', fmt(CO, 0)); setText('tQ', fmt(Q, 0)); setText('tRatioQ', fmt(Q / CO, 2));
    setText('tBSA', fmt(0.2, 2)); setText('tArea', fmt(areaC, 3)); setText('tRatioA', fmt(areaC / 0.2, 2));
    // heat
    setText('sHeatLoss', fmt(st.W.room + st.W.gas, 1)); setText('sHeatHe', fmt(st.W.he, 1)); setText('sHeatTp', fmt(st.Tp, 1));
    flag('sHeatFlag', st.Tp < 36 ? 'bad' : st.Tp < 36.5 || st.W.warmer >= q.warmerMaxW - 1e-6 ? 'warn' : 'ok', st.Tp < 36 ? 'below 36 °C' : st.Tp < 36.5 ? 'below 36.5 °C' : st.W.warmer >= q.warmerMaxW - 1e-6 ? 'warmer at full power' : 'holds');
    setText('wMet', fmt(st.W.met, 1)); setText('wEnv', fmt(st.W.env, 1)); setText('wWarm', fmt(st.W.warmer, 1)); setText('wRoom', fmt(st.W.room, 1));
    setText('wGas', fmt(st.W.gas, 2)); setText('wHe', fmt(st.W.he, 1)); setText('wExch', (st.W.exch >= 0 ? '+' : '−') + fmt(Math.abs(st.W.exch), 1));
    setText('aBath', fmt(out.bathNeeded, 1)); setText('aBathLimit', !Number.isFinite(out.bathNeeded) ? 'no bath setting up to 60 °C reaches 37 °C' : out.bathNeeded > 40 ? 'the needed setting exceeds it' : 'the needed setting is within it');
    setText('aShortM', fmt(out.shortM, 2)); setText('aShort', fmt(out.stShort.Tp, 1)); setText('aShortW', fmt(out.stShort.W.warmer, 1));
    setText('aInsulH', fmt(out.insulH, 0)); setText('aInsul', fmt(out.stInsul.Tp, 1)); setText('aInsulW', fmt(out.stInsul.W.warmer, 1));
    setText('aGas', fmt(out.stGas.Tp, 1)); setText('aGasWarm', fmt(out.stGas.W.warmer, 1)); setText('aGasW', fmt(out.gasGainW, 2));
    setText('aWarm', fmt(st.W.warmer, 1)); setText('aWarmMax', fmt(q.warmerMaxW, 0)); setText('aWarmCool', fmt(out.coolBoth, 1));
    // oxygen
    setText('sOxR', pct(o.R, 0)); setText('sOxQeff', fmt(o.Qeff * 1000, 0)); setText('sOxSa', pct(o.Sa));
    flag('sOxFlag', o.deficit ? 'bad' : o.Sa >= target ? 'ok' : 'bad', o.deficit ? 'delivery below consumption' : o.Sa >= target ? 'target met' : 'target missed');
    setText('oR', pct(o.R)); setText('oSpre', pct(o.Spre)); setText('oTransfer', fmt(o.transferMlPerMin, 1)); setText('oDO2', fmt(o.DO2MlPerMin, 1)); setText('oVO2', fmt(o.VO2MlPerMin, 1));
    var need = out.need;
    setText('oNeed', need.reachable ? fmt(need.QLPerMin * 1000, 0) + ' mL/min (' + fmt(need.QLPerMin * 1000 / q.massKg, 0) + ' mL/kg/min), reachable' :
      'not reachable: limited by ' + ({ range: 'the search range', cannula: 'the cannula flow range', drainage: 'drainage pressure', return: 'return pressure', rated: 'the oxygenator rated flow', cardiacOutput: 'the cardiac output', recirculation: 'recirculation (saturation falls beyond this flow)', none: 'the flow range searched' })[need.limit] + ' at ' + fmt(need.QLPerMin * 1000, 0) + ' mL/min');
    setText('aFlowSat', pct(out.saAtQmax)); setText('aFlowQ', fmt(out.qMax * 1000, 0)); setText('aFlowWhy', ({ cannula: 'the top of the measured 13 Fr flow range', drainage: 'the −300 mmHg drainage limit', 'return': 'the 400 mmHg return limit', range: 'the search range of ' + P.pumpFlowMlPerKgMin.max + ' mL/kg/min' })[out.qMaxWhy]); setText('aRepoSat', pct(out.saRepo)); setText('aHctSat', pct(out.saHct));
    // prime
    setText('sPrVol', fmt(pr.VprimeMl, 0)); setText('sPrBlood', fmt(pr.VbloodMl, 0)); setText('sPrHct', pct(pr.hct));
    flag('sPrFlag', pr.hct < 0.30 ? 'bad' : pr.ratio > 1 ? 'warn' : 'ok', pr.hct < 0.30 ? 'haematocrit below 30 %' : pr.ratio > 1 ? 'prime exceeds blood volume' : 'within ELSO range');
    setText('pTube', fmt(pr.components.tubing, 0)); setText('pOxy', fmt(pr.components.oxygenator, 0)); setText('pPump', fmt(pr.components.pump, 0));
    setText('pOther', fmt(pr.components.other + pr.components.heatExchanger, 0)); setText('pTotal', fmt(pr.VprimeMl, 0));
    setText('aCrysHct', pct(out.crys.hct)); setText('aCrysSa', pct(out.crys.o.Sa)); setText('aCrysDO2', fmt(out.crys.o.DO2MlPerMin, 1));
    setText('aBloodHct', pct(out.blood.hct)); setText('aBloodSa', pct(out.blood.o.Sa)); setText('aBloodDO2', fmt(out.blood.o.DO2MlPerMin, 1));
    setText('aLowVol', fmt(out.low.prime.VprimeMl, 0)); setText('aLowHct', pct(out.low.prime.hct)); setText('aLowDrop', fmt(out.low.cp.tubingDropMmHg, 0));
    setText('aQuarterDrop', fmt(out.low.cpQuarter.tubingDropMmHg, 0)); setText('aLowDrain', fmt(out.low.cp.drainMmHg, 0));
    // scenario
    setText('sScenario', state.scenario ? M.SCENARIOS.filter(function (s) { return s.id === state.scenario; })[0].name : 'none (baseline or edited inputs)');
    Array.prototype.forEach.call($('scenarios').querySelectorAll('button'), function (b) { b.classList.toggle('active', b.dataset.id === state.scenario); });
    drawSatChart(); drawHctChart(); drawTempChart(); updateLive();
  }

  function renderUq() {
    var u = state.uq; if (!u) return;
    var iv = function (k, f, d) { return f(u.outputs[k].p5, d) + '–' + f(u.outputs[k].p95, d); };
    setText('hCoolIv', iv('coolRateKPerH', fmt, 1)); setText('hSaIv', iv('Sa', pct, 0)); setText('hHctIv', iv('hctCrystalloid', pct, 0));
    setText('sUqCool', iv('coolRateKPerH', fmt, 1)); setText('sUqSa', iv('Sa', pct, 0)); setText('sUqHct', iv('hctCrystalloid', pct, 0));
    var tb = $('uqInputs'); tb.textContent = '';
    u.inputs.forEach(function (i) { var tr = document.createElement('tr'); tr.innerHTML = '<td>' + i.key + '</td><td>' + i.min + ' – ' + i.max + ' ' + P[i.key].unit + '</td>'; tb.appendChild(tr); });
    var to = $('uqOutputs'); to.textContent = '';
    var names = { coolRateKPerH: ['Cooling rate, heat exchanger off (K/h)', fmt, 2], Sa: ['Arterial saturation (%)', pct, 1], hctCrystalloid: ['Haematocrit after crystalloid prime (%)', pct, 1], TpSteady: ['Steady patient temperature (°C)', fmt, 2] };
    Object.keys(names).forEach(function (k) {
      var n = names[k], o = u.outputs[k], tr = document.createElement('tr');
      tr.innerHTML = '<td>' + n[0] + '</td><td>' + n[1](o.p5, n[2]) + '</td><td>' + n[1](o.p50, n[2]) + '</td><td>' + n[1](o.p95, n[2]) + '</td><td>' + n[1](o.min, n[2]) + '</td><td>' + n[1](o.max, n[2]) + '</td>';
      to.appendChild(tr);
    });
  }

  function renderStatic() {
    var rows = M.selfTests(), pass = rows.filter(function (r) { return r.pass; }).length, tb = $('selfTestRows'); tb.textContent = '';
    rows.forEach(function (r) {
      var tr = document.createElement('tr');
      var g = function (x) { return Math.abs(x) < 1e-3 && x !== 0 ? x.toExponential(2) : (+x.toPrecision(6)).toString(); };
      tr.innerHTML = '<td>' + r.name + '<br><span class="small">' + r.note + '</span></td><td>' + g(r.got) + '</td><td>' + g(r.expected) + '</td><td>' + r.diff.toExponential(2) + '</td><td>' + r.tol + '</td><td class="' + (r.pass ? 'ok-text' : 'bad-text') + '">' + (r.pass ? 'pass' : 'FAIL') + '</td>';
      tb.appendChild(tr);
    });
    setText('sVerPass', String(pass)); setText('sVerTotal', String(rows.length)); flag('sVerFlag', pass === rows.length ? 'ok' : 'bad', pass === rows.length ? 'all pass' : 'failures');
    var mj = M.mojoliSweep(M.defaults()), all = mj.map(function (r) { return r.heW; }), mean = all.reduce(function (a, b) { return a + b; }) / all.length;
    setText('sMojMean', fmt(mean, 1)); setText('sMojRange', fmt(Math.min.apply(null, all), 1) + '–' + fmt(Math.max.apply(null, all), 1));
    var si = M.read(M.defaults()).si, UA = M.circuitUA(si.p, true).total;
    setText('sMojB', [36, 37, 38, 39].map(function (T) { var gf = 3e-3 / 60; return fmt(UA * (T - si.p.adultRoomC) + gf * (si.gasRho * si.gasCp * (T - si.gasInC) + M.satVapourDensity(T) * si.L), 0); }).join(', '));
    var tm = $('mojoliRows'); tm.textContent = '';
    mj.forEach(function (r) { var tr = document.createElement('tr'); tr.innerHTML = '<td>' + r.BF + '</td><td>' + r.GF + '</td><td>' + r.Tset + '</td><td>' + fmt(r.roomW, 1) + '</td><td>' + fmt(r.gasW, 1) + '</td><td>' + fmt(r.heW, 1) + '</td>'; tm.appendChild(tr); });
    var tp = $('paramRows'); tp.textContent = ''; var counts = { measured: 0, guideline: 0, estimate: 0 };
    Object.keys(P).forEach(function (k) {
      var e = P[k]; counts[e.status]++;
      var tr = document.createElement('tr');
      tr.innerHTML = '<td><code>' + k + '</code></td><td>' + e.value + '</td><td>' + e.unit + '</td><td>' + e.min + ' – ' + e.max + '</td><td>' + e.status + (e.uq ? ' (UQ)' : '') + '</td><td class="small"></td>';
      tr.lastChild.textContent = e.source + (e.note ? '. ' + e.note : ''); tp.appendChild(tr);
    });
    setText('sParN', String(Object.keys(P).length)); setText('sParMeasured', String(counts.measured)); setText('sParGuide', String(counts.guideline)); setText('sParEst', String(counts.estimate));
    setText('lblVersion', VERSION);
  }

  // ---- charts ------------------------------------------------------------------
  var NS = 'http://www.w3.org/2000/svg';
  function el(name, attrs, text) { var e = document.createElementNS(NS, name); for (var k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; return e; }
  function ticks(min, max, n) { var span = max - min, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(function (s) { return s * mag; }).filter(function (s) { return span / s <= n + 1; })[0] || mag; var out = []; for (var v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(+v.toFixed(10)); return out; }
  // spec: {x:{min,max,label}, y:{min,max,label}, series:[{pts:[[x,y]],color,width}], hlines:[{y,label}], vlines:[{x,label}], markers:[{x,y,label}]}
  function drawChart(svg, spec) {
    while (svg.lastChild && svg.lastChild.nodeName !== 'title') svg.removeChild(svg.lastChild);
    var W = 640, H = 280, L = 56, R = 16, T = 16, B = 44;
    var sx = function (x) { return L + (x - spec.x.min) / (spec.x.max - spec.x.min) * (W - L - R); };
    var sy = function (y) { return T + (1 - (y - spec.y.min) / (spec.y.max - spec.y.min)) * (H - T - B); };
    ticks(spec.y.min, spec.y.max, 5).forEach(function (v) { svg.appendChild(el('line', { x1: L, x2: W - R, y1: sy(v), y2: sy(v), 'class': 'gridline' })); svg.appendChild(el('text', { x: L - 6, y: sy(v) + 4, 'text-anchor': 'end' }, String(v))); });
    ticks(spec.x.min, spec.x.max, 6).forEach(function (v) { svg.appendChild(el('text', { x: sx(v), y: H - B + 16, 'text-anchor': 'middle' }, String(v))); });
    svg.appendChild(el('line', { x1: L, x2: L, y1: T, y2: H - B, 'class': 'axis' })); svg.appendChild(el('line', { x1: L, x2: W - R, y1: H - B, y2: H - B, 'class': 'axis' }));
    svg.appendChild(el('text', { x: (L + W - R) / 2, y: H - 6, 'text-anchor': 'middle' }, spec.x.label));
    svg.appendChild(el('text', { x: 12, y: (T + H - B) / 2, 'text-anchor': 'middle', transform: 'rotate(-90 12 ' + (T + H - B) / 2 + ')' }, spec.y.label));
    (spec.hlines || []).forEach(function (h) { svg.appendChild(el('line', { x1: L, x2: W - R, y1: sy(h.y), y2: sy(h.y), 'class': 'target' })); svg.appendChild(el('text', { x: W - R - 4, y: sy(h.y) - 4, 'text-anchor': 'end' }, h.label)); });
    (spec.vlines || []).forEach(function (v) { if (v.x < spec.x.min || v.x > spec.x.max) return; svg.appendChild(el('line', { x1: sx(v.x), x2: sx(v.x), y1: T, y2: H - B, 'class': v.cls || 'target' })); svg.appendChild(el('text', { x: sx(v.x) + 4, y: T + (v.row === undefined ? 12 : 26 + 12 * v.row) }, v.label)); });
    spec.series.forEach(function (s) {
      var d = s.pts.filter(function (p) { return Number.isFinite(p[1]); }).map(function (p, j) { return (j ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + sy(Math.max(spec.y.min, Math.min(spec.y.max, p[1]))).toFixed(1); }).join(' ');
      svg.appendChild(el('path', { d: d, 'class': 'series' + (svg.drawn ? '' : ' draw'), stroke: s.color, 'stroke-width': s.width || 2 }));
    });
    svg.drawn = true;
    var lx = L + 8;
    spec.series.forEach(function (s) {
      if (!s.label) return;
      svg.appendChild(el('line', { x1: lx, x2: lx + 16, y1: T + 8, y2: T + 8, stroke: s.color, 'stroke-width': 3 }));
      var t = el('text', { x: lx + 20, y: T + 12 }, s.label); svg.appendChild(t);
      lx += 20 + s.label.length * 6.2 + 16;
    });
    (spec.markers || []).forEach(function (m) { if (m.x < spec.x.min || m.x > spec.x.max) return; svg.appendChild(el('circle', { cx: sx(m.x), cy: sy(m.y), r: 4, 'class': 'marker' })); svg.appendChild(el('text', { x: sx(m.x) + 8, y: sy(m.y) + 4 }, m.label)); });
    svg.spec = spec; svg.scale = { sx: sx, sy: sy, L: L, W: W, R: R, T: T, H: H, B: B };
    if (!svg.hoverWired) { svg.hoverWired = true; svg.addEventListener('mousemove', chartHover); svg.addEventListener('mouseleave', chartHover); }
    return svg.scale;
  }
  function chartX(svg, ev) {                     // data x under the pointer
    var spec = svg.spec, sc = svg.scale, box = svg.getBoundingClientRect(), px = (ev.clientX - box.left) * sc.W / box.width;
    return spec.x.min + (px - sc.L) / (sc.W - sc.L - sc.R) * (spec.x.max - spec.x.min);
  }
  // Readout under the pointer: a vertical line and, per series, the value at the nearest x.
  function chartHover(ev) {
    var svg = ev.currentTarget, spec = svg.spec, sc = svg.scale, old = svg.querySelector('.hover');
    if (old) svg.removeChild(old);
    if (ev.type === 'mouseleave') return;
    var x = chartX(svg, ev);
    if (x < spec.x.min || x > spec.x.max) return;
    var g = el('g', { 'class': 'hover' });
    g.appendChild(el('line', { x1: sc.sx(x), x2: sc.sx(x), y1: sc.T, y2: sc.H - sc.B }));
    var right = sc.sx(x) > (sc.L + sc.W - sc.R) / 2;
    spec.series.forEach(function (s) {
      var best = null; s.pts.forEach(function (p) { if (Number.isFinite(p[1]) && (!best || Math.abs(p[0] - x) < Math.abs(best[0] - x))) best = p; });
      if (!best) return;
      g.appendChild(el('circle', { cx: sc.sx(best[0]), cy: sc.sy(best[1]), r: 3, stroke: s.color }));
      g.appendChild(el('text', { x: sc.sx(x) + (right ? -8 : 8), y: sc.sy(best[1]) - 6, 'text-anchor': right ? 'end' : 'start' }, (s.label ? s.label + ' ' : '') + fmt(best[1], 1)));
    });
    g.appendChild(el('text', { x: sc.sx(x) + (right ? -8 : 8), y: sc.H - sc.B - 6, 'text-anchor': right ? 'end' : 'start' }, fmt(x, spec.x.max - spec.x.min > 100 ? 0 : 1)));
    svg.appendChild(g);
  }
  var tempScale = null;
  function drawTempChart() {
    var r = state.run, min = Math.min.apply(null, r.Tp.concat(r.Tc)), max = Math.max.apply(null, r.Tp.concat(r.Tc));
    var lo = Math.floor(Math.min(min, 35) - 0.5), hi = Math.ceil(Math.max(max, 38) + 0.5);
    var step = Math.max(1, Math.floor(r.t.length / 300));
    var pts = function (arr) { var o = []; for (var i = 0; i < r.t.length; i += step) o.push([r.t[i] / 60, arr[i]]); o.push([r.t[r.t.length - 1] / 60, arr[r.t.length - 1]]); return o; };
    tempScale = drawChart($('chartTemp'), { x: { min: 0, max: state.hours * 60, label: 'time (min)' }, y: { min: lo, max: hi, label: 'temperature (°C)' },
      series: [{ pts: pts(r.Tc), color: '#9db5c4', label: 'circuit' }, { pts: pts(r.Tp), color: '#221e1a', label: 'patient' }],
      hlines: [{ y: 37, label: '37 °C' }],
      vlines: state.events.map(function (e, j) { return { x: e.t / 60, label: e.label, cls: 'event', row: j }; }) });
    $('chartTemp').appendChild(el('line', { id: 'tempCursor', 'class': 'cursor', x1: tempScale.sx(0), x2: tempScale.sx(0), y1: tempScale.T, y2: tempScale.H - tempScale.B }));
  }
  function drawSatChart() {
    var p = state.p, q = state.out.q, series = [];
    [['Avalon 15 %', 0.15, '#2f7bb0'], ['Origen 38 %', 0.38, '#b8471f'], ['malpositioned 42 %', 0.42, '#5f6b76']].forEach(function (c) {
      var pts = []; for (var f = 40; f <= P.pumpFlowMlPerKgMin.max; f += 4) pts.push([f, 100 * M.oxygen(Object.assign({}, p, { recircFraction: c[1], pumpFlowMlPerKgMin: f })).Sa]);
      series.push({ pts: pts, color: c[2], label: c[0] });
    });
    drawChart($('chartSat'), { x: { min: 40, max: P.pumpFlowMlPerKgMin.max, label: 'pump flow (mL/kg/min)' }, y: { min: 0, max: 100, label: 'arterial saturation (%)' }, series: series,
      hlines: [{ y: 100 * q.satTarget, label: 'ELSO target ' + pct(q.satTarget, 0) + ' %' }],
      vlines: [{ x: state.out.qMax * 1000 / q.massKg, label: ({ cannula: 'cannula flow range', drainage: 'drainage −300 mmHg', 'return': 'return 400 mmHg', range: 'search range' })[state.out.qMaxWhy] }],
      markers: [{ x: q.pumpFlowMlPerKgMin, y: 100 * state.out.o.Sa, label: 'now' }] });
  }
  function drawHctChart() {
    var q = state.out.q, pr = state.out.pr, series = [];
    [['red cells added (Hct 35 %)', 0.35, '#b8471f'], ['crystalloid', 0, '#2f7bb0']].forEach(function (c) {
      var pts = []; for (var v = 50; v <= 450; v += 10) pts.push([v, 100 * M.mixHct(q.hctPatient, pr.VbloodMl, c[1], v)]);
      series.push({ pts: pts, color: c[2], label: c[0] });
    });
    drawChart($('chartHct'), { x: { min: 50, max: 450, label: 'prime volume (mL)' }, y: { min: 0, max: 60, label: 'haematocrit after connection (%)' }, series: series,
      hlines: [{ y: 30, label: 'ELSO infant prime target 30–40 %' }], vlines: [{ x: pr.VbloodMl, label: 'blood volume', cls: 'cursor' }],
      markers: [{ x: pr.VprimeMl, y: 100 * pr.hct, label: 'this circuit' }] });
  }

  // ---- clock ------------------------------------------------------------------
  function updateLive() {
    var r = state.run, i = Math.min(r.t.length - 1, Math.round(state.t / DT)), w = r.W[i];
    setText('lblT', Math.floor(r.t[i] / 3600) + ':' + ('0' + Math.floor(r.t[i] % 3600 / 60)).slice(-2) + ' h');
    setText('lblTp', fmt(r.Tp[i], 1)); setText('lblTc', fmt(r.Tc[i], 1));
    setText('lblGasW', fmt(w.gas, 1)); setText('lblHeW', fmt(w.he, 1)); setText('lblRoomW', fmt(w.room, 1)); setText('lblMetW', fmt(w.met, 1)); setText('lblWarmW', fmt(w.warmer, 1));
    var c = $('tempCursor'); if (c && tempScale) { var x = tempScale.sx(r.t[i] / 60); c.setAttribute('x1', x); c.setAttribute('x2', x); }
    var q = state.out.q, svg = $('circuit'), QmL = state.out.si.Q * 6e7;
    svg.classList.toggle('stopped', QmL <= 0); svg.classList.toggle('no-gas', state.out.si.GF <= 0);
    svg.style.setProperty('--flow-s', QmL > 0 ? Math.min(4, Math.max(0.3, 0.8 * 360 / QmL)).toFixed(2) + 's' : '1s');
    svg.style.setProperty('--warmer', (w.warmer / q.warmerMaxW).toFixed(2));
    var k = Math.min(1, Math.max(0, (r.Tp[i] - 30) / 7)), warm = [243, 220, 200], cold = [221, 226, 234];
    var skin = 'rgb(' + warm.map(function (v, j) { return Math.round(cold[j] + (v - cold[j]) * k); }).join(',') + ')';
    Array.prototype.forEach.call(svg.querySelectorAll('.body'), function (e) { e.style.fill = skin; });
  }
  var lastFrame = null, scrubbing = false;
  function frame(now) {
    if (lastFrame !== null && !state.paused && !scrubbing) {
      var end = state.run.t[state.run.t.length - 1];
      state.t = Math.min(end, state.t + (now - lastFrame) / 1000 * state.speed);
      updateLive();
    }
    lastFrame = now; requestAnimationFrame(frame);
  }
  // Drag on the temperature chart to move the clock.
  function scrub(ev) {
    if (ev.type === 'mousedown') scrubbing = true;
    if (!scrubbing) return;
    if (ev.type === 'mouseup' || ev.type === 'mouseleave') { scrubbing = false; return; }
    var end = state.run.t[state.run.t.length - 1];
    state.t = Math.min(end, Math.max(0, chartX($('chartTemp'), ev) * 60)); updateLive();
  }

  // ---- CSV ------------------------------------------------------------------
  function csv() {
    var r = state.run, lines = ['# Neonatal ECMO Simulator ' + VERSION + ' run export', '# parameter,value,unit'];
    Object.keys(P).forEach(function (k) { lines.push('# ' + k + ',' + state.out.q[k] + ',' + P[k].unit); });
    lines.push('t_s,Tp_C,Tc_C,metabolic_W,patient_loss_W,warmer_W,exchange_W,circuit_room_loss_W,gas_loss_W,heat_exchanger_W');
    for (var i = 0; i < r.t.length; i++) { var w = r.W[i]; lines.push([r.t[i], r.Tp[i].toFixed(4), r.Tc[i].toFixed(4), w.met.toFixed(3), w.env.toFixed(3), w.warmer.toFixed(3), w.exch.toFixed(3), w.room.toFixed(3), w.gas.toFixed(3), w.he.toFixed(3)].join(',')); }
    return lines.join('\n') + '\n';
  }

  // ---- wiring ------------------------------------------------------------------
  function init() {
    buildScenarios(); renderStatic(); writeInputs();
    TEXT.forEach(function (k) { $(k).addEventListener('input', onText); });
    RANGE.forEach(function (k) { $(k + 'R').addEventListener('input', onRange); });
    $('speed').addEventListener('change', function () { state.speed = Number(this.value); });
    ['mousedown', 'mousemove', 'mouseup', 'mouseleave'].forEach(function (t) { $('chartTemp').addEventListener(t, scrub); });
    ['heOn', 'warmerOn', 'cannula', 'tubing', 'prime'].forEach(function (k) { $(k).addEventListener('change', onOther); });
    $('btnPause').addEventListener('click', function () { state.paused = !state.paused; $('btnPause').textContent = state.paused ? 'Resume' : 'Pause'; });
    $('btnReset').addEventListener('click', function () { state.paused = false; $('btnPause').textContent = 'Pause'; recompute(); });
    $('btnDefaults').addEventListener('click', function () { state.p = M.defaults(); state.scenario = null; state.hours = 2; writeInputs(); recompute(); });
    $('btnCsv').addEventListener('click', function () {
      var blob = new Blob([csv()], { type: 'text/csv' });
      if (this.href && this.href.indexOf('blob:') === 0) URL.revokeObjectURL(this.href);
      this.href = URL.createObjectURL(blob);
    });
    Array.prototype.forEach.call(document.querySelectorAll('#contents a'), function (a) {
      a.addEventListener('click', function () { var d = $(a.getAttribute('href').slice(1)); if (d) d.open = true; });
    });
    var target = location.hash && $(location.hash.slice(1));   // getElementById: querySelector throws on a hash like "#1"
    if (target && target.tagName === 'DETAILS') target.open = true;
    $('controls').addEventListener('submit', function (e) { e.preventDefault(); });
    recompute();
    requestAnimationFrame(frame);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
