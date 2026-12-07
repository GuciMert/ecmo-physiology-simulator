# Verification and validation

Structured on the FDA guidance *Assessing the Credibility of Computational Modeling and Simulation in Medical Device Submissions* (17 November 2023): question of interest, context of use, model risk, the eight categories of credibility evidence, and an adequacy assessment. The guidance is written for regulatory submissions; it is used here as a discipline for saying what evidence exists and what does not. Nothing in this document is a submission or a claim of validation.

## 1. Question of interest

How do circuit scale and operating choices bound thermal stability, effective oxygen delivery and haematocrit in a computational model of neonatal venovenous ECMO? The decision the model informs is a reader's understanding of three coupled difficulties; no device, design or patient decision is made from it.

## 2. Context of use

An interactive, self-contained web page and the same engine under Node compute, for an idealised 3 kg neonate and a ¼″ circuit with a 13 Fr double-lumen cannula: (i) the two-node heat balance and its response to the heat exchanger, the warmer, the room and the prime; (ii) the steady-state oxygen balance with recirculation; (iii) the haematocrit after connection for a given prime. Outputs are shown as values with 90 % intervals from sampled inputs, as scenarios, and as reproducible experiments. The model is used for education and as a portfolio demonstration of modelling practice. It is not used in or near patient care, device design or procurement. Model influence on any decision: none.

## 3. Model risk

Decision consequence: no decision about a patient or a device depends on the model, so the consequence of a wrong result is a misunderstanding by a reader, corrected by the limitations the page carries. Model influence: none. Model risk: low. The credibility goals below are set accordingly: code verification to the level of analytical solutions and an independent implementation; plausibility and a comparison with published aggregate data for the thermal model; explicit statements of absent validation.

## 4. Credibility evidence by category

| Category | Present | What exists |
|---|---|---|
| 1. Code verification | yes | 21 self-tests run on every page load and under Node (`tests/test_*.js`): exponential solution of the single-node problem (relative error 7 × 10⁻¹⁵), two-node steady-state residual (< 10⁻¹³ K/s) across the warmer controller's kinks, energy conservation over 2 h (relative 10⁻⁶), observed RK4 order 4.01, Fick recirculation identity (10⁻¹⁶), bisection against the closed form (0), right-atrial mixing identity, red-cell mass conservation, ELSO tubing table, clamping and flag checks. Independent SciPy implementation (`tests/crosscheck.py`, DOP853 integrator, Brent root finder) on 13 parameter sets (defaults, six scenarios, a rated-flow case, five random sets): largest differences 2.9 × 10⁻⁶ K (patient), 2.0 × 10⁻⁶ K (circuit), 2 × 10⁻¹⁶ in saturation, 0 in haematocrit (`tests/validation.json`). Golden snapshot of 50 default outputs (`tests/golden.json`). |
| 2. Model calibration | no | No parameter was fitted. `adultUAFitFactor` exists for a declared calibrated variant and is 1. |
| 3. Bench test validation | no | None for this model. The Mojoli comparison below is a comparison against published aggregate statistics of an adult circuit, not a validation (applicability to the neonatal circuit is limited: different geometry, flows and gas flows; no comparator uncertainty beyond the published SD). |
| 4. In vivo validation | no | None. |
| 5. Population-based validation | no | None. |
| 6. Emergent model behaviour | partly | The gas-flow dependence of heat loss emerges from the humidification term and matches the direction Mojoli et al. report (p < 0.001). The blood-flow independence is a consequence of the well-mixed assumption and is therefore not evidence. The saturation maximum against flow (E4) emerges from proportional recirculation and matches the qualitative CFD argument of Rasooli et al. (2021); it has no measured comparator. |
| 7. Model plausibility | yes | Every governing equation is a conservation law or a standard constitutive relation (`docs/mathematical-model.md`); every parameter has a source and a status (`docs/parameter-registry.md`: 58 parameters, of which 25 measured or specified, 18 guideline, 15 estimated with their reasoning). The crystalloid haematocrit range (E5) coincides with the 17–29 % measured by Merkle et al. (2004) on non-haemic primes in infants under 6 kg, a plausibility check rather than a validation because the CPB setting differs. |
| 8. Calculation verification / UQ on the COU simulations | yes | Time-step convergence on the scenario runs (E6: fourth order, 5 s step converged to round-off, 120 s unstable against a 39 s circuit time constant). Latin-hypercube uncertainty on the headline results (400 runs, twelve inputs over their registry ranges): cooling rate 0.1–3.4 K/h, arterial saturation 52–93 %, crystalloid haematocrit 16.7–25.1 %, steady patient temperature 35.4–36.9 °C. |

## 5. Credibility factors and achieved levels

- *Software quality assurance*: one engine file, no dependencies, every function exercised by a test; browser checks (51) on the built page in Chrome; the published `index.html` is byte-identical to the tested one (SHA-256 in `tests/validation.json`).
- *Numerical code verification*: analytical solutions and an independent implementation, as above.
- *Model form*: documented with assumptions and their consequences (`docs/model-assumptions.md`).
- *Model inputs*: registry with ranges and status; estimates sampled in the uncertainty analysis.
- *Relevance to the context of use*: the model computes exactly the quantities the page shows; no result is used beyond that.

## 6. Adequacy assessment

For the context of use (education and demonstration of modelling practice) the evidence is adequate: the equations are solved correctly, their basis is stated, their uncertainty is reported, and the page says on every screen that it is not a basis for clinical decisions. For any other context of use (device design, protocol design, patient management) the evidence is inadequate, because categories 3, 4 and 5 are absent and the thermal coefficients are estimates. The model would need bench measurement of a neonatal circuit's heat loss and of recirculation against flow before any such use could be considered.

## 7. Limitations of this assessment

The comparison with Mojoli et al. uses published aggregate statistics; their individual data points were not available. The self-tests and the cross-check were written by the same author as the engine; the Python implementation was written from the equations, not from the JavaScript, but a shared misunderstanding of the physics would pass both, and a fresh review of version 1.0 did find one case (the rated-flow cap) where both had followed the same shortcut; the cross-check now solves that case as a 2 × 2 system. See `docs/limitations.md`.

## Comparison with Mojoli et al. 2015: first run, coefficients fixed from geometry

Run on 6 December 2026 with `adultUAFitFactor = 1`, room 22 °C, gas inlet 22 °C dry, adult circuit UA 2.73 W/K (3/8" tubing 4 m, oxygenator housing 0.10 m², pump head 0.02 m², h = 10 W/(m²K)).

Model: mean 52.8 W, SD 9.5 W, range 38.2–69.2 W over the 36 conditions. Measured (Experiment A): 58 ± 12 W, range 37.5–90 W. The model mean lies inside the measured band and 9 % below the measured mean; the model range is narrower than the measured one. Qualitative checks: heat loss independent of blood flow (spread 0.000 %, by construction of the well-mixed circuit node); rises with gas flow and with set temperature (as measured, p < 0.001 in the source). Experiment B (ΔT = 0, BF 3, GF 3 L/min, 36–39 °C): model 44.0, 47.1, 50.1, 53.2 W against 49 ± 7 W (range 40–55).

No calibrated variant was added: the first result is inside the band, so `adultUAFitFactor` stays at 1.

| BF (L/min) | GF (L/min) | T set (°C) | Room loss (W) | Gas loss (W) | Heat exchanger (W) |
|---|---|---|---|---|---|
| 1 | 0 | 36 | 38.2 | 0.0 | 38.2 |
| 1 | 0 | 37 | 40.9 | 0.0 | 40.9 |
| 1 | 0 | 38 | 43.6 | 0.0 | 43.6 |
| 1 | 0 | 39 | 46.3 | 0.0 | 46.3 |
| 1 | 5 | 36 | 38.2 | 9.8 | 47.9 |
| 1 | 5 | 37 | 40.9 | 10.3 | 51.2 |
| 1 | 5 | 38 | 43.6 | 10.9 | 54.5 |
| 1 | 5 | 39 | 46.3 | 11.4 | 57.8 |
| 1 | 10 | 36 | 38.2 | 19.5 | 57.7 |
| 1 | 10 | 37 | 40.9 | 20.6 | 61.5 |
| 1 | 10 | 38 | 43.6 | 21.7 | 65.3 |
| 1 | 10 | 39 | 46.3 | 22.9 | 69.2 |
| 3 | 0 | 36 | 38.2 | 0.0 | 38.2 |
| 3 | 0 | 37 | 40.9 | 0.0 | 40.9 |
| 3 | 0 | 38 | 43.6 | 0.0 | 43.6 |
| 3 | 0 | 39 | 46.3 | 0.0 | 46.3 |
| 3 | 5 | 36 | 38.2 | 9.8 | 47.9 |
| 3 | 5 | 37 | 40.9 | 10.3 | 51.2 |
| 3 | 5 | 38 | 43.6 | 10.9 | 54.5 |
| 3 | 5 | 39 | 46.3 | 11.4 | 57.8 |
| 3 | 10 | 36 | 38.2 | 19.5 | 57.7 |
| 3 | 10 | 37 | 40.9 | 20.6 | 61.5 |
| 3 | 10 | 38 | 43.6 | 21.7 | 65.3 |
| 3 | 10 | 39 | 46.3 | 22.9 | 69.2 |
| 5 | 0 | 36 | 38.2 | 0.0 | 38.2 |
| 5 | 0 | 37 | 40.9 | 0.0 | 40.9 |
| 5 | 0 | 38 | 43.6 | 0.0 | 43.6 |
| 5 | 0 | 39 | 46.3 | 0.0 | 46.3 |
| 5 | 5 | 36 | 38.2 | 9.8 | 47.9 |
| 5 | 5 | 37 | 40.9 | 10.3 | 51.2 |
| 5 | 5 | 38 | 43.6 | 10.9 | 54.5 |
| 5 | 5 | 39 | 46.3 | 11.4 | 57.8 |
| 5 | 10 | 36 | 38.2 | 19.5 | 57.7 |
| 5 | 10 | 37 | 40.9 | 20.6 | 61.5 |
| 5 | 10 | 38 | 43.6 | 21.7 | 65.3 |
| 5 | 10 | 39 | 46.3 | 22.9 | 69.2 |
