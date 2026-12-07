# Experiments

Six reproducible computational experiments on the default 3 kg neonate and ¼″ circuit. `sh experiments/run_all.sh` runs them with the page's own engine (`model.js` under Node writes the CSV files in `experiments/out/`) and draws the figures with `experiments/plot.py`. Every number below is copied from those files; the engine and parameters are the ones in `src/params.js` at version 1.0.0. Unless stated, inputs are the registry defaults: room 22 °C, pump flow 120 mL/kg/min, sweep gas 1:1, water bath 37 °C, servo warmer on, Avalon 13 Fr preset (recirculation 15 %), red cells added to the prime (haematocrit 35 %), no native lung function.

The model is an idealised one (two well-mixed thermal nodes, a steady-state oxygen balance, a mixing law for the prime). The results say what the model does under its assumptions; they are not measurements.

## E1. Thermal equilibrium with and without the heat exchanger and the warmer

**Question.** Can the heat exchanger alone, the radiant warmer alone, or both together hold the neonate at 37 °C in a 22 °C room?
**Hypothesis.** Neither device alone; both together just below 37 °C, because the circuit's loss to the room exceeds what a 37 °C water bath returns.
**Variables.** Independent: `heOn`, `warmerOn` (four combinations). Dependent: steady patient and circuit temperatures and the power balance. Controlled: everything else at default.
**Result.** Exchanger and warmer: patient 36.8 °C, circuit 36.1 °C; the circuit loses 22.7 W to the room and 0.7 W to the gas, the exchanger returns 8.8 W, so the circuit takes 14.5 W from the patient and the warmer runs at its 25 W cap. Exchanger only: 34.0 °C. Warmer only: 33.8 °C (warmer at its cap). Neither: 24.6 °C.
**Interpretation.** With the bath at the usual 37 °C the circuit settles below the patient and is a heat sink; the page's "bath needed for 37 °C" search gives 41.0 °C, above the ELSO 40 °C limit. In practice the warmer carries the difference and, at the default 25 W cap, runs flat out to do so, which is why the circuit's loss is easy to overlook.
**Limitations.** The patient loss coefficient (1.2 W/K) and the warmer cap (25 W) are estimates; the uncertainty analysis (E6) spans them. Figure: `e1_equilibrium.png`.

## E2. Cooling on battery with the water bath off

**Question.** How fast does the neonate cool if mains power fails and the pump runs on battery with the water bath off (ELSO IV.A.5d), with and without the radiant warmer?
**Hypothesis.** Several degrees in the hour of battery time when the warmer is also lost.
**Variables.** Independent: `warmerOn` during the outage. Dependent: patient temperature over 60 min from the steady state of E1. Controlled: pump, sweep gas and room unchanged.
**Result.** Warmer still on: 36.8 → 34.9 °C after 60 min. Warmer off too: 36.8 → 29.1 °C.
**Interpretation.** The circuit's surface and the patient's own loss together exceed the metabolic heat several times over; without an external heat source the 3 kg body and 250 mL circuit cool by almost 8 K in the first hour. The battery hour that ELSO specifies for the pump is not an hour of thermal reserve.
**Limitations.** Evaporative loss is not modelled and the room is assumed still; a wrapped infant would lose less. Figure: `e2_battery.png`.

## E3. Sensitivity to room temperature and to the outer heat-transfer coefficient

**Question.** How much do the two main environmental estimates move the steady temperatures?
**Hypothesis.** About a degree across their plausible ranges.
**Variables.** Independent: `roomC` 18–28 °C; `hExtWPerM2K` 6–15 W/(m²K), one at a time. Dependent: steady patient and circuit temperatures.
**Result.** Room 18 → 28 °C: patient 35.8 → 36.9 °C. Coefficient 6 → 15 W/(m²K): patient 36.8 → 36.1 °C.
**Interpretation.** Both effects are of the order of the registry's uncertainty, which is why the page reports intervals rather than single values; neither moves the conclusion of E1.
**Limitations.** One-at-a-time sensitivity; interactions are covered by the Latin-hypercube sampling in E6. Figure: `e3_sensitivity.png`.

## E4. Arterial saturation against flow for three cannula presets

**Question.** Does more pump flow reach the ELSO 80 % arterial saturation target when recirculation rises with flow?
**Hypothesis.** Yes for the Avalon preset, no for the Origen presets, because recirculation scales with flow and eats the gain.
**Variables.** Independent: pump flow 60–200 mL/kg/min; cannula preset (Avalon 15 %, Origen 38 %, malpositioned 42 % at the 120 mL/kg/min reference). Dependent: arterial and venous saturation, effective flow, oxygen delivery; drainage pressure and the cannula flow-range flag.
**Result.** At 120 mL/kg/min: Avalon 87.9 %, Origen 77.0 %, malpositioned 74.1 %. Avalon reaches 80 % from 95 mL/kg/min and 96.4 % at 200. Origen peaks at 79.4 % at 160 mL/kg/min and never reaches 80 %; malpositioned peaks at 75.2 % at 145. Within 60–200 mL/kg/min no run exceeds the measured 13 Fr flow range (762 mL/min) or the −300 mmHg drainage limit.
**Interpretation.** With proportional recirculation, saturation against flow has a maximum; beyond it more flow is more recirculation. The first fix for a high-recirculation cannula is position or design, not flow, which is what Rasooli et al. (2021) argue from the CFD.
**Limitations.** The proportional flow dependence of recirculation is an assumption (van Heijst et al. 2001 report the direction, not the slope); the Avalon drainage relation is used for all presets. Figure: `e4_saturation.png`.

## E5. Haematocrit and oxygen delivery against prime volume

**Question.** What does the prime's volume and composition do to the haematocrit at connection and to oxygen delivery?
**Hypothesis.** A crystalloid prime of the order of the blood volume roughly halves both; red cells added to the prime keep both near the pre-connection values.
**Variables.** Independent: prime volume 50–400 mL; prime haematocrit 0 (crystalloid) or 0.35 (red cells added). Dependent: haematocrit after connection, haemoglobin, arterial saturation and oxygen delivery from the oxygen balance at that haemoglobin. Controlled: blood volume 255 mL (85 mL/kg), patient haematocrit 0.45.
**Result.** Crystalloid: 100 mL prime → haematocrit 32.3 %, delivery 80.1 mL/min; 250 mL → 22.7 %, 53.8 mL/min (arterial saturation 78.7 %). Red cells added: 100 mL → 42.2 %, 107.0 mL/min; 250 mL → 40.0 %, 101.2 mL/min (87.9 %).
**Interpretation.** The crystalloid curve crosses the ELSO 30–40 % band near 130 mL, below any realistic ¼″ circuit; the low-prime circuit (about 110 mL) comes close. The red-cell prime removes the dilution at the cost of donor exposure and the electrolyte handling ELSO describes. Merkle et al. (2004) measured 17–29 % on non-haemic primes of 190–300 mL in infants under 6 kg, the same range the mixing law gives.
**Limitations.** Instantaneous mixing; no plasma proteins, platelets or clotting factors, which dilute the same way. Figure: `e5_prime.png`.

## E6. Time-step convergence and parameter uncertainty

**Question.** Is the fixed-step integrator converged at the step the page uses (5 s), and how wide are the headline results across the registry ranges?
**Hypothesis.** Fourth-order convergence; stability lost when the step exceeds about 2.8 times the circuit node's time constant.
**Variables.** Independent: time step 1–120 s against a 0.25 s reference (heat exchanger and warmer off, 2 h); the twelve registry inputs tagged for uncertainty, sampled by Latin hypercube (400 runs, seed 1). Dependent: end-of-run temperature error; percentiles of the headline results.
**Result.** Circuit time constant 39 s. The 120 s step is unstable; 60 s gives an error of 6.9 × 10⁻⁸ K, 30 s 1.8 × 10⁻⁹ K, 15 s 8.3 × 10⁻¹¹ K, 8 s 5.8 × 10⁻¹² K (observed order 4.2–4.5); below 4 s the error is round-off (≈ 10⁻¹³ K). Uncertainty (5th–95th percentile): cooling rate with the exchanger off 0.1–3.4 K/h (median 1.9); arterial saturation 52–93 % (median 80 %); haematocrit after a crystalloid prime 16.7–25.1 % (median 20.5 %); steady patient temperature 35.4–36.9 °C.
**Interpretation.** The page's 5 s step is converged to round-off; the uncertainty is dominated by the estimated loss coefficients and the warmer's power and band for the thermal results and by the recirculation and cardiac-output ranges for saturation. The wide saturation interval is the point: the same circuit can meet or miss the target depending on the cannula and the patient.
**Limitations.** Inputs are sampled independently and uniformly; correlations between them (a larger neonate with a larger cardiac output) are not represented. Figure: `e6_numerics.png`.
