# Neonatal ECMO Simulator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single self-contained HTML page that computes, for an idealised 3 kg neonate on VV-ECMO, the heat balance, the recirculation–oxygen balance and the prime–haematocrit balance, each as problem → alternatives → limits, with a sourced parameter registry, self-tests, a Python cross-check, reproducible experiments and FDA-framed documentation, in a repository ready for GitHub Pages.

**Architecture:** One JavaScript engine (`model.js`, plain functions, no state) reads a parameter registry (`src/params.js`) and is used by three callers: the page (`src/app.js`), the Node tests and the experiment runner. Python only cross-checks the engine (`tests/crosscheck.py`) and plots CSVs (`experiments/plot.py`). `build.py` concatenates `src/` into `index.html`.

**Tech Stack:** Vanilla JavaScript (ES2017, no runtime dependencies), Node 22 for tests, Python 3 with NumPy/SciPy/matplotlib, Python Playwright driving the installed Google Chrome for browser checks. Fonts from `@fontsource/fira-sans` and `@fontsource/literata` (npm) embedded as base64.

**Spec:** `docs/superpowers/specs/2026-12-06-neonatal-ecmo-simulator-design.md`

## Global Constraints

- English, impersonal scientific prose; no sentence that reads as a clinical recommendation.
- Every number on the page comes from `model.js` or from an input labelled as such; none hard-coded in `body.html` or `app.js`.
- Every parameter in `src/params.js` has `value, unit, min, max, status ∈ {measured, guideline, estimate}, source`; estimates say how they were estimated.
- The Mojoli comparison is run once with geometry-fixed coefficients and the first result is kept whatever it is; a fitted variant, if added, is labelled "calibrated (FDA category 2)".
- Never the words "validated" or "clinically validated" about this model.
- Repository layout exactly as in the spec; `index.html` at the root; no build step needed to serve.
- Button copy: "Reset simulation", "Restore default values". Ribbon: "A mathematical model of an idealised circuit and patient, not a basis for clinical decisions." Footer: "Simplified model for educational and portfolio purposes."
- Internal units SI (W, K, kg, m³/s, m³); registry and display units as listed in the registry (L/min, mL, °C, mmHg). Conversion happens inside `model.js`, once, at parameter read.
- Commits end with the attribution lines in the session reminder.

## Review Focus

1. Pump flow above cardiac output (`Q·(1−R) > CO`): saturations must stay ≤ 1 and `Qeff` must cap at `CO` — test in Task 3.
2. Oxygen consumption that no setting can meet (`Cv` would go negative): the engine must return `deficit: true` and finite numbers, never NaN — test in Task 3.
3. Pump stopped or sweep gas off (`Q = 0`, `GF = 0`): no division by zero; gas loss 0; patient–circuit exchange 0; cooling continues from the patient's own losses — test in Task 2.
4. Water-bath setting above 40 °C or below 30 °C, prime volume 0, haematocrit outside 0–0.7: the engine clamps to the registry range and reports `clamped: [keys]`; the page shows the clamp — tests in Tasks 2, 4 and 7.
5. Non-numeric or empty input in the page: the field is refused with a message and the last valid value stays; the simulation does not stop — test in Task 7.

---

### Task 1: Parameter registry and literature file

**Files:**
- Create: `src/params.js`, `docs/literature-review.md`, `docs/parameter-registry.md` (generated), `tests/test_params.js`, `tests/registry_md.js`, `package.json` (scripts only, no dependencies)

**Interfaces:**
- Produces: `PARAMS` — object `{ key: { value, unit, min, max, status, source, note? } }`, exported as `module.exports` in Node and `window.ECMO_PARAMS` in the browser. Keys and registry units (fixed here, used by every later task):
  - patient: `massKg` (3), `bloodVolumeMlPerKg`, `cardiacOutputMlPerKgMin`, `vo2MlPerKgMin` (6, guideline, ELSO v1.4 II.A.2), `metabolicW` (basal heat production of a term neonate, W), `bodyCpJPerKgK`, `patientUA_WPerK` (loss to the room without a warmer), `warmerOn` (1/0, servo radiant warmer), `warmerMaxW`, `warmerSetC` (37), `lungFraction` (0, fraction of pulmonary flow leaving fully saturated), `hctPatient` (fraction), `mchcGPerDl` (34)
  - room and gas: `roomC` (22), `gasInC` (22), `gasFlowLPerMin`, `gasToBloodRatio` (1, guideline, ELSO II.E)
  - circuit: `pumpFlowMlPerKgMin` (120, guideline, ELSO II.A.2 range 100–120), `tubingIdInch` (0.25; option 0.1875), `tubingLengthM` (drainage + return), `tubingWallM`, `oxygenatorPrimeMl`, `oxygenatorAreaM2` (housing outer surface), `pumpHeadPrimeMl`, `heatExchangerPrimeMl`, `otherPrimeMl` (cannula, connectors), `hExtWPerM2K` (free convection + radiation, estimate), `heOn` (1/0), `heEffectiveness`, `bathC` (37, guideline, ELSO II.G, max 40), `primeC` (37), `primeHct` (0 crystalloid; 0.35 blood-added, guideline ELSO II.F 30–40 %)
  - oxygenator: `ratedFlowLPerMin`, `outletSat` (0.95 at rated flow, ELSO II.D), `outletPo2MmHg` (500, ELSO IV.B.2c), `oxygenatorDropMmHgPerLPerMin`, `satTarget` (0.80, ELSO IV.A.1)
  - cannula: `recircFraction` (preset values from Rasooli 2021 / Jamil 2018 / Jamil 2020), `recircPerLPerMin` and `recircQrefLPerMin` (their flow dependence, linear about the reference flow), `cannulaFlowAt100MmHgLPerMin` (drainage lumen), `returnFlowAt100MmHgLPerMin`, `suctionLimitMmHg` (−300, ELSO II.C.1), `outletLimitMmHg` (400, ELSO II.C.2), `rapMmHg` (5–10, ELSO IV.B.4)
  - physical constants: `bloodRhoKgPerM3`, `bloodCpJPerKgK`, `gasRhoKgPerM3`, `gasCpJPerKgK`, `latentHeatJPerKg`, `pvcKWPerMK`
  - adult (Mojoli) circuit: `adultTubingIdInch` (0.375), `adultTubingLengthM`, `adultOxygenatorAreaM2`, `adultBloodFlowLPerMin`, `adultGasFlowLPerMin`, `adultSetC`
- Produces: `docs/literature-review.md` — one entry per source: citation, DOI, how it was read (full text / abstract / figure read by eye), what was taken from it.

- [ ] **Step 1: Read the sources not yet read** — Rasooli 2021 (PMC9750623) and Jamil 2018 (PMC5947122) full text through the PubMed tool; abstracts of Jamil 2020, Nishinaka 2006, Skarsgard 2004, the Perfusion 2023 Fick review, Buck 2003. Search (PubMed, then web) for: neonatal blood volume per kg, term neonate basal metabolic rate or heat production, specific heat of the body, neonatal ECMO circuit prime volumes by component (¼″ tubing, Quadrox-iD Pediatric, pump heads), 13 Fr Avalon Elite and Origen pressure–flow, pediatric oxygenator rated flow, Rotaflow PLS circuit geometry. Record each hit's DOI and how far it was read. Where nothing is found, record "not found" and the estimate's reasoning.

- [ ] **Step 2: Write the failing test** `tests/test_params.js`: for every key, `value`, `min`, `max` are finite numbers with `min ≤ value ≤ max`, `unit` and `source` are non-empty strings, `status` is one of the three; every `estimate` has a `note`; the keys listed above all exist.

- [ ] **Step 3: Run** `node tests/test_params.js` — expected: fails, module missing.

- [ ] **Step 4: Write `src/params.js`** with the registry (UMD: `module.exports` if `module` exists, else `window.ECMO_PARAMS`), `docs/literature-review.md`, and `tests/registry_md.js` which writes `docs/parameter-registry.md` as a table (key, value, unit, range, status, source) from `PARAMS`. Add `package.json` with scripts `test`, `registry`, `build`, `experiments`.

- [ ] **Step 5: Run** `node tests/test_params.js && node tests/registry_md.js` — expected: "params: N checked, 0 failed" and the markdown file written.

- [ ] **Step 6: Commit** `feat: parameter registry and literature review`

---

### Task 2: Thermal engine

**Files:**
- Create: `model.js` (UMD; `const P = typeof require === 'function' ? require('./src/params.js') : window.ECMO_PARAMS`; exports `window.ECMO` / `module.exports`), `tests/test_thermal.js`

**Interfaces:**
- Consumes: `PARAMS` (Task 1).
- Produces (all pure; `p` is a plain object `{key: value}` in registry units, obtained from `defaults()`):
  - `defaults() → p`; `read(p) → {si, clamped: string[]}` converts to SI and clamps to registry ranges.
  - `satVapourDensity(TC) → kg/m³` (Magnus: `p_sat = 610.94·exp(17.625·T/(T+243.04))`, `ρ = p_sat·0.018015/(8.314·(T+273.15))`).
  - `gasHeatLossW(TcC, p) → W` = `GF·[ρ_g·c_g·(Tc − gasIn) + ρ_vsat(Tc)·L]`, GF in m³/s; 0 when GF is 0.
  - `circuitUA(p) → {tubing, oxygenator, total}` W/K from `h·A` with `A = π·(ID + 2·wall)·L` for tubing and `oxygenatorAreaM2`; wall conduction added in series (`t/(k·A)`).
  - `thermalRates(s, p) → {dTp, dTc, W: {met, env, warmer, exch, room, gas, he}}` with `s = {Tp, Tc}` in °C, the two-node balance of the spec; `he = ε·ṁ·c·(bath − Tc)` when `heOn`, else 0; `warmer = min(warmerMaxW, max(0, k·(warmerSet − Tp)))` with `k = warmerMaxW` per kelvin when `warmer` is `'servo'`, 0 when `'off'`; `exch = ṁ·c·(Tc − Tp)`.
  - `thermalStep(s, p, dt) → s'` RK4.
  - `thermalRun(p, {hours, dt, events, s0}) → {t[], Tp[], Tc[], W[]}` with `events = [{t, set: {key: value}}]` applied at `t`; `s0` defaults to `{Tp: 37, Tc: primeC}`.
  - `thermalSteady(p) → {Tp, Tc, W}` by Newton on the two rates with a numeric Jacobian, tolerance 1e-9 K, 50 iterations.
  - `mojoliSweep(p) → rows [{BF, GF, Tset, heW}]` for BF ∈ {1,3,5} L/min, GF ∈ {0,5,10}, Tset ∈ {36,37,38,39}, circuit-only steady state (`heW = room loss + gas loss` at `Tc = Tset`, adult geometry).

- [ ] **Step 1: Write the failing tests** `tests/test_thermal.js` (each prints got/expected/tol):
  - `vapour_37`: `satVapourDensity(37)·1000` within 2 % of 43.9 g/m³.
  - `gas_off`: `gasHeatLossW(37, {…gasFlowLPerMin: 0})` is 0.
  - `single_node_analytic`: with `pumpFlow = 0`, warmer off, GF 0, `Tp(t) = Troom + M/UA + (T0 − Troom − M/UA)·exp(−UA·t/C)` at t = 3600 s matches `thermalRun` within 1e-6 K relative.
  - `two_node_steady`: `thermalSteady` rates both < 1e-9 K/s; `thermalRun` for 12 h ends within 1e-4 K of it.
  - `energy_conservation`: over a 2 h run with dt 1 s, `C_p·ΔTp + C_c·ΔTc` equals the trapezoid integral of net power within 1e-3 relative.
  - `rk4_order`: error against the analytic single-node solution at dt = 8, 4, 2 s gives observed order ≥ 3.5.
  - `pump_stopped`: `Q = 0` → `W.exch = 0`, no NaN, `dTp < 0` with warmer off and `metabolicW < patientUA·(37 − roomC)`.
  - `bath_clamped`: `read({…bathC: 45}).clamped` contains `'bathC'` and `si.bathC` equals the registry max.
  - `mojoli_shape`: in `mojoliSweep`, for each (GF, Tset) the spread over BF is < 1 % of the mean; `heW` increases with GF and with Tset; mean over all 36 rows is printed with the 37.5–90 W band (no pass/fail on the band — that is the comparison, not a test).

- [ ] **Step 2: Run** `node tests/test_thermal.js` — expected: fails, `model.js` missing.

- [ ] **Step 3: Implement the functions above in `model.js`.** Capacities: `C_p = massKg·bodyCp`, `C_c = Vprime·ρ_b·c_b` where `Vprime` comes from `primeVolume(p)` (Task 4 defines it; implement the sum here as `primeMl(p)` and let Task 4 reuse it). Mass flow `ṁ = Q_m3s·ρ_b`.

- [ ] **Step 4: Run** `node tests/test_thermal.js` — expected: all rows pass; the Mojoli mean printed.

- [ ] **Step 5: Record the first Mojoli result** in `docs/verification-validation.md` under "Comparison with Mojoli et al. 2015 — first run, coefficients fixed from geometry": the 36 values, mean, range, and the three qualitative checks. If the mean is outside 37.5–90 W, add `adultUAFitFactor` to the registry (status `estimate`, note "calibrated to Mojoli mean, FDA category 2"), default 1, and a second sweep row set with the factor set so the mean equals 58 W; keep both in the document and in `mojoliSweep(p, {fitted: true})`.

- [ ] **Step 6: Commit** `feat: thermal engine with self-tests and first Mojoli comparison`

---

### Task 3: Recirculation and oxygen engine

**Files:**
- Modify: `model.js`; Create: `tests/test_oxygen.js`

**Interfaces:**
- Consumes: `read`, `defaults` (Task 2); `hbGPerDl` from Task 4 when present, otherwise `hctPatient·mchc`.
- Produces:
  - `o2Content(sat, po2MmHg, hbGPerDl) → mL/dL` = `1.34·Hb·sat + 0.003·po2`.
  - `oxygen(p, {hbGPerDl?}) → {Qeff, R, Sa, Sv, Spre, Spost, Ca, Cv, Cpa, DO2MlPerMin, transferMlPerMin, capped, rated, deficit}`:
    - `R = min(0.95, recircFraction + recircPerLPerMin·(Q − Qref))`; `Qeff = min(Q·(1 − R), CO)`; `capped = Qeff === CO`.
    - `Cin = R·Cout + (1 − R)·Cv`; oxygenator outlet `Cout_full = o2Content(outletSat_eff, outletPo2, Hb)` with `outletSat_eff = 1.0` below rated flow and the ELSO rated-flow cap on transfer: `transfer = min(Q·(Cout_full − Cin), ratedFlow·ΔC_rated)` where `ΔC_rated = o2Content(0.95, 100, 12) − o2Content(0.75, 40, 12)`; `Cout = Cin + transfer/Q`; `rated = transfer` hit the cap.
    - `Cpa = (Qeff·Cout + (CO − Qeff)·Cv)/CO`; `Ca = (1 − lungFraction)·Cpa + lungFraction·o2Content(0.98, 100, Hb)`; `Cv = Ca − VO2/CO`.
    - Solve for `Cv` by bisection on `[0, Ca_max]` to 1e-9; `deficit = true` and `Cv = 0` when no root exists. `Spre` is the saturation of `Cin`. `Q = 0` returns `Sa = Sv` from the lung term only, no NaN.
  - `oxygenClosedForm(p) → Cv` for the uncapped linear case (test oracle).
  - (`flowForTarget` is defined in Task 4, after `circuitPressures` exists.)

- [ ] **Step 1: Write the failing tests** `tests/test_oxygen.js`:
  - `fick_identity`: `(Spre − Sv)/(Spost − Sv)` equals `R` within 1e-9 (uncapped case).
  - `closed_form`: `oxygen(p).Cv` equals `oxygenClosedForm(p)` within 1e-9 with `ratedFlow` set to 100 L/min.
  - `no_recirculation_full_support`: `R = 0, lungFraction = 0, Q = CO` → `Sa` within 1e-6 of `outletSat` for the chosen Hb.
  - `qeff_capped`: `pumpFlow = 3·CO` → `Qeff === CO`, `Sa ≤ 1`, `capped === true`.
  - `deficit`: `vo2 = 100 mL/kg/min` → `deficit === true`, all outputs finite.
  - `pump_off`: `Q = 0` → finite outputs, `transfer = 0`.
  - `ra_mixing`: `Cpa` equals `(Qeff·Cout + (CO − Qeff)·Cv)/CO` within 1e-12, and with `lungFraction = 1` `Sa` equals 0.98 within 1e-9.
  - `default_saturation_printed`: prints `Sa` at defaults for each cannula preset (no assertion).

- [ ] **Step 2: Run** `node tests/test_oxygen.js` — expected: fails, functions missing.

- [ ] **Step 3: Implement in `model.js`.**

- [ ] **Step 4: Run** `node tests/test_oxygen.js` — expected: all pass; default `Sa` per preset printed.

- [ ] **Step 5: Commit** `feat: recirculation and oxygen balance`

---

### Task 4: Prime, haemodilution and circuit pressures

**Files:**
- Modify: `model.js`; Create: `tests/test_prime.js`

**Interfaces:**
- Produces:
  - `primeMl(p) → {tubing, oxygenator, pump, heatExchanger, other, total}` with `tubing = π·(ID/2)²·L` in mL.
  - `prime(p) → {VprimeMl, VbloodMl, ratio, hct, hbGPerDl, hctAfter: {crystalloid, blood}}` with `hct = (hctPatient·Vblood + primeHct·Vprime)/(Vblood + Vprime)`, `hb = hct·mchc`.
  - `tubingResistance(idInch) → mmHg per (L/min) per m` from the ELSO II.J table by interpolation on `1/ID⁴` anchored at the four entries (3/16: 1.2, ¼: 2.5, 3/8: 5, ½: 10 L/min at 100 mmHg per metre).
  - `circuitPressures(p, QLPerMin) → {drainMmHg, returnMmHg, tubingDropMmHg, overSuction, overOutlet}`: `drain = −(100·Q/cannulaFlowAt100 + R_tube·L/2·Q) + rap`; `return = 100·Q/returnFlowAt100 + R_tube·L/2·Q + oxygenatorDrop(Q)` with `oxygenatorDrop` linear from a registry `oxygenatorDropMmHgPerLPerMin`; flags against −300 and +400.
  - `oxygen(p)` (Task 3) now takes `hbGPerDl` from `prime(p)` by default.
  - `flowForTarget(p, target) → {QLPerMin, reachable, limit}` scanning `Q` upward in 10 mL/min steps from 0 to 5× the default to the smallest `Sa ≥ target`; stops early and reports `limit ∈ {'drainage','return','rated','cardiacOutput','none'}` from `circuitPressures` flags and the `oxygen` cap flags.

- [ ] **Step 1: Write the failing tests** `tests/test_prime.js`:
  - `mass_conservation`: `hct·(Vblood + Vprime)` equals `hctPatient·Vblood + primeHct·Vprime` within 1e-12.
  - `no_prime`: all prime components 0 → `hct === hctPatient`.
  - `same_hct`: `primeHct = hctPatient` → unchanged.
  - `clamp`: `hctPatient = 0.9` → clamped to registry max, `clamped` contains the key.
  - `elso_table`: `tubingResistance(0.25)` gives 2.5 L/min at 100 mmHg over 1 m within 1e-9; `tubingResistance(0.1875)` 1.2.
  - `suction_flag`: at `cannulaFlowAt100` ×3.5 flow, `overSuction === true`.
  - `flow_for_target`: with `recircFraction = 0` and defaults, `flowForTarget(p, 0.80).reachable === true` and `oxygen` at that flow gives `Sa ≥ 0.80`; with `cannulaFlowAt100` set to 0.1 L/min, `limit === 'drainage'`.
  - `default_ratio_printed`: prints `ratio` and `hctAfter` for both primes.

- [ ] **Step 2: Run** `node tests/test_prime.js` — expected: fails.

- [ ] **Step 3: Implement in `model.js`;** wire `oxygen` to `prime`; replace Task 2's provisional `primeMl` if it differs.

- [ ] **Step 4: Run** `node tests/test_prime.js && node tests/test_oxygen.js && node tests/test_thermal.js` — expected: all pass.

- [ ] **Step 5: Commit** `feat: prime, haemodilution and circuit pressures`

---

### Task 5: Scenarios, headline, uncertainty, self-test registry, golden snapshot

**Files:**
- Modify: `model.js`; Create: `tests/test_model.js` (runs the self-test registry), `tests/golden.js`, `tests/golden.json`, `tests/run_all.sh`

**Interfaces:**
- Produces:
  - `SCENARIOS` — array of `{id, name, sentence, set: {key: value}, events: [{t, set}], hours}` with ids `heOff`, `batteryBathOff`, `coldPrime`, `crystalloidVsBlood`, `malposition`, `lowPrime`; `batteryBathOff` sets `heOn: false` and `warmer: 'off'` at t = 0 for 1 h (ELSO IV.A.5d); `coldPrime` sets `s0.Tc = roomC`; `lowPrime` sets `tubingIdInch = 0.1875` and the small-oxygenator prime.
  - `headline(p) → {coolRateKPerH, Sa, hctCrystalloid}` where `coolRateKPerH` is the patient's mean cooling rate over the first hour of `heOff`.
  - `uncertainty(p, n = 400, seed = 1) → {inputs: [{key, min, max}], outputs: {coolRateKPerH, Sa, hctCrystalloid, TpSteady: {p5, p50, p95}}}` — Latin hypercube over the registry keys tagged `uq: true` (choose ≥ 8: `hExtWPerM2K`, `metabolicW`, `patientUA_WPerK`, `bloodVolumeMlPerKg`, `cardiacOutputMlPerKgMin`, `recircFraction`, `oxygenatorPrimeMl`, `heEffectiveness`), seeded PRNG (mulberry32), rank-sampled with a shuffle.
  - `selfTests() → rows [{id, name, got, expected, diff, tol, pass, note}]` — the assertions of Tasks 2–4 re-expressed as rows so the page can show them; `tests/test_model.js` runs the same rows under Node.
  - `golden()` — default outputs of `headline`, `oxygen`, `prime`, `thermalSteady`, and the six scenario end states, as a flat `{name: number}` map.

- [ ] **Step 1: Write the failing tests:** `tests/test_model.js` (every `selfTests()` row passes; count printed), `tests/golden.js` (every `golden()` value within 1e-9 of `tests/golden.json`; with `--write` it writes the file), and a `uq_shape` test: 400 rows, `p5 ≤ p50 ≤ p95`, same output with the same seed, different with another seed.

- [ ] **Step 2: Run** `node tests/test_model.js` — expected: fails.

- [ ] **Step 3: Implement;** write `tests/run_all.sh`: params, thermal, oxygen, prime, model, golden, then (Task 6) crosscheck, then (Task 7) e2e; exits non-zero on any failure.

- [ ] **Step 4: Run** `node tests/golden.js --write && sh tests/run_all.sh` — expected: all pass.

- [ ] **Step 5: Commit** `feat: scenarios, headline results, uncertainty and self-test registry`

---

### Task 6: Python cross-check

**Files:**
- Create: `tests/crosscheck.py`, `tests/crosscheck_cases.json` (written by `node tests/crosscheck_cases.js`), `tests/crosscheck_cases.js`, `tests/validation.json`

**Interfaces:**
- Consumes: `model.js` under Node to produce cases; produces `tests/validation.json` `{cases, maxAbsDiff: {TpK, TcK, Sa, hct}, pass}`.

- [ ] **Step 1: Write `tests/crosscheck_cases.js`** — 12 parameter sets (defaults; each scenario; two random sets with seed 7 within registry ranges), each with the engine's `thermalRun` at 2 h (`Tp`, `Tc` at 10 min intervals), `oxygen`, `prime`, written to `crosscheck_cases.json`.

- [ ] **Step 2: Write `tests/crosscheck.py`** — independent implementation: the two-node ODE with `scipy.integrate.solve_ivp(method='DOP853', rtol=1e-10, atol=1e-12)`, the Fick balance with `scipy.optimize.brentq`, the haematocrit mixing in NumPy; reads the cases, writes `validation.json`; prints the max differences; fails if `TpK > 0.01`, `TcK > 0.01`, `Sa > 1e-6`, `hct > 1e-12`.

- [ ] **Step 3: Run** `node tests/crosscheck_cases.js && python3 tests/crosscheck.py` — expected: pass with the differences printed. Any disagreement is a bug in one side: find which with the analytic cases before changing anything.

- [ ] **Step 4: Commit** `test: SciPy cross-check of the engine`

---

### Task 7: The page

**Files:**
- Create: `src/styles.css`, `src/body.html`, `src/app.js`, `src/fonts.css` (generated), `make_fonts.py`, `build.py`, `tests/e2e.py`, `tests/shots.py`, `docs/screenshots/`

**Interfaces:**
- Consumes: everything `window.ECMO` exports (Tasks 2–5).
- Produces: `index.html` at the root; `tests/e2e.py` run by `tests/run_all.sh`.

- [ ] **Step 1: Fonts.** `npm pack @fontsource/fira-sans @fontsource/literata` into a temp dir; `make_fonts.py` base64-embeds the Latin woff2 files (weights 400/500/600 for Fira Sans, 400/400i for Literata) into `src/fonts.css`. If npm is refused, `fonts.css` falls back to a system stack and the README says so.

- [ ] **Step 2: Write `src/body.html`** — header (title, ribbon sentence, "Reset simulation", "Restore default values", pause); first screen: circuit SVG (neonate on the left, double-lumen cannula in the right atrium, drainage line to pump, oxygenator with sweep-gas inlet and outlet, heat exchanger with water bath, return line; live labels with ids `lblTp`, `lblTc`, `lblSa`, `lblSv`, `lblQ`, `lblHeW`, `lblGasW`, `lblRoomW`), control panel (one input per registry key the page exposes: mass, pump flow per kg, gas ratio, room temperature, warmer, bath temperature, heat exchanger on/off, cannula preset, tubing size, prime type, lung fraction), answer panel (three headline results with 90 % intervals, then the three module summaries); contents list `<nav id="contents">` of the 11 sections; the 11 `<details>` sections of the spec, each `<summary>` holding title, one sentence and a live result span; footer.

- [ ] **Step 3: Write `src/styles.css`** — light ground, 4 px spacing grid, nine type sizes, Fira Sans for UI and Literata for prose, first screen ≤ 840 px high at 1280 px wide, a red label on a closed section whose result is bad (target missed, suction limit, clamped input), charts as inline SVG.

- [ ] **Step 4: Write `src/app.js`** — reads inputs into `p`, validates (empty/non-numeric → message under the field, value unchanged, run continues), runs `thermalRun` with time acceleration (1 simulated hour per 20 real seconds; pause/resume), updates labels, draws three SVG charts (temperature vs time; `Sa` vs pump flow with the target line and the reachable-flow boundary; haematocrit vs prime volume for both primes), fills the self-test table from `selfTests()`, the Mojoli table from `mojoliSweep`, the uncertainty table from `uncertainty` (computed once at load in a worker-free loop, < 1 s), scenario buttons that apply `SCENARIOS[i]`, and CSV export (parameters + time series) through a download link.

- [ ] **Step 5: Write `build.py`** — concatenates `fonts.css`, `styles.css`, `body.html`, `src/params.js`, `model.js`, `app.js` into `index.html`; refuses to build if any `<span class="live">` in `body.html` has literal digits in it (hard-coded numbers).

- [ ] **Step 6: Write `tests/e2e.py`** (Playwright, `channel='chrome'`, `file://` URL): no console errors; every live label non-empty and numeric within 2 s; contents list has 11 links that each scroll to an open section; each scenario button changes `lblTp` or `lblSa` or the haematocrit label; typing `abc` into the mass field shows the message and keeps the value; typing `45` into the bath field shows the clamp note; "Reset simulation" restores t = 0; CSV link produces a blob with a header row; the first screen fits 840 px at 1280×900; no horizontal overflow at 1024, 1280, 1440, 1920 px. `tests/shots.py` saves two screenshots for the README.

- [ ] **Step 7: Run** `python3 build.py && python3 tests/e2e.py` — expected: "e2e: N passed, 0 failed".

- [ ] **Step 8: Commit** `feat: simulator page with browser checks`

---

### Task 8: Experiments

**Files:**
- Create: `experiments/run_all.js`, `experiments/plot.py`, `experiments/run_all.sh`, `experiments/out/*.csv`, `experiments/out/*.png`, `docs/experiments/README.md`

- [ ] **Step 1: Write `experiments/run_all.js`** producing one CSV per spec experiment: `e1_equilibrium.csv` (steady `Tp`, `Tc`, `heW` with HE on/off, warmer on/off), `e2_battery.csv` (time series 60 min, bath off), `e3_sensitivity.csv` (`roomC` 18–28, `hExt` ×0.5–×2, each alone), `e4_saturation.csv` (`Sa` over `Q` 60–160 mL/kg/min × three cannula presets, with the limit flags), `e5_prime.csv` (hct over prime 50–400 mL × two primes, and `DO2` from `oxygen` at each), `e6_numerics.csv` (error vs dt; `uncertainty` percentiles).

- [ ] **Step 2: Write `experiments/plot.py`** — one PNG per CSV, figure rules from the project's figure-style skill (`claude-science:sci-core-figure-style`), 300 dpi, labelled axes with units.

- [ ] **Step 3: Run** `sh experiments/run_all.sh` — expected: six CSVs and six PNGs; `git status` shows them.

- [ ] **Step 4: Write `docs/experiments/README.md`** — per experiment: question, hypothesis, variables, configuration (the registry keys and values), result (numbers copied from the CSV), interpretation, limitations.

- [ ] **Step 5: Commit** `feat: reproducible experiments`

---

### Task 9: Documentation and repository files

**Files:**
- Create: `docs/mathematical-model.md`, `docs/model-assumptions.md`, `docs/limitations.md`, `README.md`, `LICENSE` (MIT, Mert's name), `CITATION.cff`, `CHANGELOG.md`; Modify: `docs/verification-validation.md`

- [ ] **Step 1: `docs/mathematical-model.md`** — every equation of Tasks 2–4 with symbols, units, the function that implements it, and the parameter keys it reads.
- [ ] **Step 2: `docs/model-assumptions.md`** — one line per assumption with its consequence (well-mixed nodes, dry sweep gas in and saturated out, recirculation as a preset, no CO₂, no native heart dynamics, linear cannula resistance, …).
- [ ] **Step 3: `docs/verification-validation.md`** — FDA 2023 structure: question of interest, context of use (education and portfolio; model influence none on any decision), model risk (low: no decision depends on it), then the eight evidence categories each marked present/absent with what exists: code verification (self-tests, cross-check, RK4 order), calibration (the fitted Mojoli variant if any), bench validation (none; Mojoli is a comparison against aggregate statistics of an adult circuit), in vivo (none), population (none), emergent behaviour (BF independence and GF dependence of heat loss; recirculation formula identity), plausibility (equation rationale), calculation verification/UQ (time-step convergence, LHS intervals); adequacy assessment: adequate for the context of use, not for anything else.
- [ ] **Step 4: `docs/limitations.md`** and `README.md`** (what it is, screenshot, live link placeholder, how to run tests and experiments, the three-step Pages recipe, the sources list, "not a basis for clinical decisions").
- [ ] **Step 5: `CITATION.cff`, `CHANGELOG.md` (1.0.0), `LICENSE`.**
- [ ] **Step 6: Run** `sh tests/run_all.sh` once more — expected: all pass; `index.html` SHA-256 recorded in `tests/validation.json`.
- [ ] **Step 7: Commit** `docs: model, assumptions, V&V, limitations, README`

---

### Task 10: Review passes and hand-over

- [ ] **Step 1: Code review** with `ponytail:ponytail-review` on the whole branch; fix what it finds; `sh tests/run_all.sh`.
- [ ] **Step 2: Design pass** with `unslop:unslop` on the page (keep palette family, typefaces, layout); rebuild; `python3 tests/e2e.py`.
- [ ] **Step 3: Prose pass** with `anthropic-skills:humanizer` on `body.html` text, README and docs.
- [ ] **Step 4: Final verification** — `sh tests/run_all.sh && sh experiments/run_all.sh`; open `index.html` in Chrome through `tests/shots.py` and look at both screenshots.
- [ ] **Step 5: GitHub** — `gh repo create GuciMert/ecmo-physiology-simulator --public --source . --push` (or, if refused, attach the repository the person creates and push); then report the Pages recipe. Write the project note to the claude.ai Project.
- [ ] **Step 6: Commit** `chore: review passes and release 1.0.0`
