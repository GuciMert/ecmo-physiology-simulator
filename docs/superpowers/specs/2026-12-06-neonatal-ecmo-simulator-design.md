# Neonatal ECMO simulator: design

Date: 6 December 2026. Status: draft for Mert's approval.

## Intent

Third simulator in Mert's portfolio, after the hospital airflow simulator and the infusion pump simulator. A browser page that shows one thing about neonatal venovenous ECMO: the extracorporeal circuit is large compared with the patient, and three familiar difficulties of neonatal ECMO follow from that one fact. For each difficulty the page computes the problem, the alternatives practitioners actually use, and where each alternative runs out.

The three difficulties:

1. **Heat.** The circuit loses heat to the room and to the sweep gas; a 3 kg neonate produces a few watts. Without the heat exchanger the patient cools; the heat exchanger itself is bounded (water bath below 40 °C, low blood flow).
2. **Recirculation.** A double-lumen cannula in a neonatal right atrium returns part of the oxygenated blood straight back into the drainage lumen. Effective flow and arterial saturation fall; the fixes (more flow, repositioning, a second cannula, higher haematocrit) each have a limit.
3. **Priming volume.** The prime volume is of the same order as the neonate's whole blood volume. A crystalloid prime dilutes the haematocrit to a level at which oxygen delivery collapses; a blood prime and a low-prime circuit each cost something else.

The three are coupled on the page: haematocrit from (3) sets oxygen content in (2); the flow chosen in (2) and the tubing chosen in (3) set the heat-loss surface and the heat-exchanger capacity in (1).

Audience: PhD admissions readers and MedTech reviewers. They will open the live page, read the first screen, click into two or three sections, and look at the repository. Research question for the write-up: *How do circuit scale and operating choices bound thermal stability, effective oxygen delivery and haematocrit in a computational model of neonatal VV-ECMO?*

## Goals

- One self-contained HTML page (no server, no build step at run time), served from the repository root by GitHub Pages, as in the two earlier projects.
- Each section closed by default: title, one sentence, live result; details on click. A contents list ("index") under the header listing every section.
- English, impersonal scientific prose that reads naturally (same register as the other two projects), then a humanizer pass.
- Every displayed number comes from the model or from an input labelled as such. No hard-coded results.
- A `docs/` folder structured on the FDA 2023 credibility guidance: question of interest, context of use, model risk, and the eight evidence categories, each stating what evidence exists and what does not.
- Mojoli et al. (2015) used as a comparison point for the thermal model, never called validation. Their result that heat loss depends on gas flow and temperature but not on blood flow must come out of the model, not be put in.
- Sensitivity and uncertainty: Latin-hypercube sampling over the parameters the sources give ranges for, fixed seed, reported as 90 % intervals on the first screen's main results.
- Self-tests on page load against analytical solutions; a Python cross-check of the same equations with SciPy; one command runs everything.
- Repository ready for `GuciMert/ecmo-physiology-simulator`: `index.html` at the root, `src/`, `tests/`, `docs/`, README with screenshot and the three-step Pages recipe, CITATION.cff, CHANGELOG.

## Non-goals

- VA-ECMO, ECPR, ECCO₂R. The architecture must not block a later VA extension, but nothing is built for it.
- CO₂ clearance, acid–base, anticoagulation, haemolysis, drug pharmacokinetics (the prime's effect on volume of distribution is mentioned in one sentence with a source, not modelled).
- A virtual patient with cardiac or lung dynamics. Cardiac output, oxygen consumption and metabolic heat are inputs with sourced defaults.
- Scenario authoring, user accounts, data upload. Scenarios are a fixed list of presets.
- FastAPI, React, Jupyter. Rejected because they remove the live demo and double the work; the Python side is one cross-check script and one experiments script.

## Anti-goals

- Any sentence that reads as a clinical recommendation or a patient-specific instruction.
- Calling the model validated, calibrated to a patient, or representative of a named device beyond what the cited source measured.
- A decorative dashboard: no gauges, countdowns, gradients or indicators that show nothing.
- Numbers on the page that cannot be traced to an equation and a source in `docs/`.

## Constraints

- Sources in hand (read in full): ELSO General Guidelines v1.4 (2017); ELSO 2025 Narrative Guideline on ECMO Training (ASAIO J 2026); FDA, Assessing the Credibility of Computational Modeling and Simulation in Medical Device Submissions (2023); Mojoli et al. 2015 (two-page poster abstract: aggregate statistics and two scatter figures only).
- Found and to be read in the literature phase: Rasooli et al. 2021 (J Biomech, PMC9750623, 13 Fr Avalon vs Origen DLC, CFD); Jamil et al. 2018 (Artif Organs, PMC5947122, 13 Fr DLC in a patient-specific atrium, ~38 % of oxygenated blood lost to recirculation in correct position); Jamil et al. 2020 (Perfusion, malposition, 39 ± 4 %); Nishinaka et al. 2006 (ASAIO J, 99 mL low-prime circuit vs 260 mL); Skarsgard et al. 2004 (J Pediatr Surg, ELSO registry: cephalad cannula no outcome benefit); Perfusion 2023 review of the Fick principle in ECMO; Buck 2003 (Clin Pharmacokinet, prime volume and volume of distribution). Numbers still to be sourced: neonatal blood volume per kg, neonatal metabolic heat production, neonatal circuit prime volumes by component, tubing geometry, oxygenator and heat-exchanger thermal properties, 13 Fr DLC pressure–flow relation.
- No fabricated references, constants or results. Where a number is an estimate, the parameter registry says "estimate" and gives the reasoning.
- Mojoli's circuit is an adult Rotaflow PLS; the neonatal circuit's heat-loss surface must be scaled from geometry, and the page must say the 58 ± 12 W figure is adult-circuit data.

## Approaches considered

1. **Python engine + FastAPI + React + Jupyter** (the pasted plan). Looks like production engineering; no live demo without a server; two codebases to keep equal; weeks of work. Rejected.
2. **Single HTML page, JavaScript engine, Python cross-check, GitHub Pages** (the form of the two earlier projects). Live link, consistent portfolio, one engine, academic documents in `docs/`. **Chosen by Mert.**
3. Python-only package with matplotlib figures and no interactive page. Cheapest, but the portfolio point is the interactive demonstration. Rejected.

Within (2), the scope choice was between an adult VV-ECMO thermal study (the pasted plan) and a neonatal study of three coupled scale problems. Mert chose the neonatal study with all three problems.

## The model

### Shared inputs

Neonate mass (default 3 kg), blood volume per kg, cardiac output, oxygen consumption (ELSO: 6 mL/kg/min for neonates), metabolic heat production, room temperature, radiant warmer on/off, pump flow (ELSO: 100–120 mL/kg/min for neonatal VV), sweep gas flow and ratio (ELSO: 1:1 for full support), cannula (13 Fr double-lumen, preset recirculation fractions), tubing diameter and length (¼″ default; 3/16″ as the low-prime option), oxygenator and heat-exchanger prime volumes, water-bath temperature (ELSO: below 40 °C, usually 37 °C), prime type (crystalloid, blood-added to a target haematocrit).

### 1. Thermal module

Lumped-parameter energy balance with two nodes: patient blood/core and circuit blood. Circuit losses: to the room through tubing and housings, `UA·(T − T_room)` with UA scaled from surface area; to the sweep gas in the oxygenator, sensible plus latent heat of the water that saturates the gas, proportional to gas flow. Heat-exchanger gain: effectiveness model bounded by the water-bath ceiling. Patient node: metabolic heat in, environmental loss out (warmer on or off), exchange with the circuit through the blood flow. Outputs: steady-state temperatures, time course after a change (heat exchanger off; power failure with the water bath switched off, as ELSO advises on battery), heat-exchanger power at steady state.

Initial condition: the circuit is primed and warmed to the water-bath temperature before connection (ELSO: the water bath is turned on to warm the prime). Prime temperature is an input, so the connection transient with an unwarmed prime at room temperature is a scenario of its own: a prime volume of the order of the neonate's blood volume at 22 °C is a step of several degrees.

Comparison with Mojoli: run the model at the adult conditions of their Experiment A (BF 1/3/5 L/min, GF 0/5/10 L/min, T 36–39 °C) and report whether the predicted heat-exchanger power lies in 37.5–90 W with mean near 58 W, whether it rises with GF and T, and whether it is insensitive to BF. Experiment B's 49 ± 7 W at ΔT = 0 is a second point. Points read by eye from the two figures are marked as such, as in the airflow project. Order of work for this comparison: the room-loss coefficients are fixed from geometry and standard free-convection values *before* the comparison is run, and that first result is reported whatever it is. If it misses the band, the miss stays on the page, and a second, declared variant with the overall UA fitted to the 58 W mean is added as calibration evidence (FDA category 2), never as validation; the page then shows both and says which the neonatal results use.

### 2. Recirculation and oxygen module

Recirculation fraction R is an input with presets from the CFD studies (Avalon 13 Fr in correct position; Origen 13 Fr; malpositioned), with the flow dependence they report. No mechanistic recirculation model is claimed. Effective flow `Q_eff = Q·(1 − R)`. Right-atrial mixing of returned and systemic venous blood; the oxygenator brings its outlet to a saturation set by rated flow (ELSO: 95 % at rated flow, inlet 75 %); the Fick balance with the patient's oxygen consumption is solved for venous and arterial saturation. The native lung is one parameter: the fraction of pulmonary blood flow that leaves the lung fully saturated (0 = no native gas exchange, the ELSO "full support" case and the default; 1 = normal lung). It exists so that the page can show how little lung function changes the picture, and so that the default result (which may miss the 80 % target at a 38 % recirculation preset) is read as the full-support case rather than as an error. Outputs: arterial saturation against the ELSO VV target (above 80 %), oxygen delivery, the flow needed to reach the target, and whether that flow is reachable under the cannula pressure–flow relation and the ELSO suction limit (−300 mmHg). Alternatives shown with their limit: more flow (drainage pressure), repositioning (R preset), cephalad cannula (registry: no outcome benefit), higher haematocrit (links to module 3).

### 3. Prime and haemodilution module

Conservation of red-cell mass at the moment of connection: `Hct_mix = (Hct_patient·V_blood + Hct_prime·V_prime) / (V_blood + V_prime)`, with V_prime summed from components. Prime options: crystalloid; red cells added to reach the ELSO infant target (30–40 %); low-prime circuit (smaller tubing, smaller oxygenator). Outputs: haematocrit after connection, extracorporeal-to-blood-volume ratio, the resulting oxygen content fed to module 2, and for the low-prime option the tubing pressure drop at the chosen flow against the ELSO tubing table and pressure limits. Costs of each option stated with sources (donor exposure, potassium and citrate for blood prime; resistance for small tubing).

### Numerics and verification

Thermal ODEs by RK4 with a fixed step and a time-step convergence experiment; the linear case also solved analytically (matrix exponential) for the self-test. Modules 2 and 3 are algebraic; the Fick balance is solved by bisection. Self-tests on load: single-node exponential cooling, two-node steady state, energy conservation over a run, Fick identity, red-cell mass conservation, Mojoli-condition sweep bounds. Python cross-check (`tests/crosscheck.py`): the same equations with SciPy's integrator and root finder over a fixed parameter set; agreement reported in `tests/validation.json`. Uncertainty: Latin hypercube, 400 runs, fixed seed, inputs and ranges listed in the parameter registry.

### Experiments (reproducible, in `docs/experiments/`)

Each with research question, hypothesis, variables, configuration, result, interpretation, limitations:

1. Thermal equilibrium of the neonate with and without the heat exchanger.
2. Cooling rate on battery with the water bath off (transport and power-failure case).
3. Room-temperature and heat-transfer-coefficient sensitivity.
4. Arterial saturation against recirculation fraction and flow; the reachable-flow boundary.
5. Haematocrit against prime volume and prime type; its effect on oxygen delivery.
6. Time-step convergence and parameter uncertainty.

The numbers come from the JavaScript engine (`model.js` run under Node writes the CSV files), so every figure in `docs/` is produced by the same code the page runs; `experiments/plot.py` only draws the PNG figures from those CSV files, following the project's figure style rules. `tests/crosscheck.py` stays a comparison of the engine against an independent SciPy implementation and produces no results of its own. One command, `experiments/run_all.sh`, runs both steps.

## The page

Desktop layout, light ground, plain technical lines, as in the two earlier projects; the look gets its own character in a later unslop pass. First screen: header with the ribbon sentence ("A mathematical model of an idealised circuit and patient, not a basis for clinical decisions"), a circuit diagram (SVG: neonate, double-lumen cannula, pump, oxygenator with sweep gas, heat exchanger with water bath, tubing) annotated with live temperatures, saturations and flows; the control panel; the answer panel leading with the three headline results and their 90 % intervals. Under it, the contents list and the sections:

1. The scale problem (volumes, flows and powers side by side: patient vs circuit)
2. Heat
3. Recirculation and oxygen
4. Prime and haematocrit
5. Scenarios (fixed presets: heat exchanger off; power failure on battery; connection with an unwarmed prime; crystalloid vs blood prime; malpositioned cannula; low-prime circuit)
6. Comparison with Mojoli et al. 2015
7. Uncertainty and sensitivity
8. Verification (self-test table)
9. Model, assumptions and parameter registry
10. Limitations
11. References (how each source was read)

Controls: pause, reset ("Reset simulation"), restore defaults; CSV export of the current time series and parameters. Footer: "Simplified model for educational and portfolio purposes."

## Repository

```
index.html            built page (root, for Pages)
src/                  styles.css, body.html, app.js, model.js, fonts.css
build.py              concatenates src/ into index.html
model.js              engine, also loaded by Node tests
tests/                test_model.js, golden.js, crosscheck.py, run_all.sh, validation.json
experiments/          run_all.sh, run_all.js (engine → CSV), plot.py (CSV → PNG), outputs
docs/                 literature-review.md, mathematical-model.md, model-assumptions.md,
                      parameter-registry.md, verification-validation.md, limitations.md,
                      experiments/, screenshots/
README.md  LICENSE  CITATION.cff  CHANGELOG.md
```

No runtime dependencies. Node for tests, Python 3 with NumPy/SciPy/matplotlib for the cross-check and experiments.

## Order of work

Literature and parameter registry first (sources read, numbers recorded with status: measured, guideline, estimate), then the engine with its self-tests, then the Python cross-check, then the page, then experiments and docs, then review passes (code review, unslop, humanizer), then the GitHub hand-over.

## Decided by Mert

- Form: single page + Python cross-check + GitHub Pages (6 Dec 2026).
- Scope: neonatal VV-ECMO; all three problems: heat, recirculation, prime (6 Dec 2026).
- A contents list on the page (6 Dec 2026).
- From the earlier projects, carried over: English, impersonal scientific prose, each section one sentence plus live result with details on click, "Reset simulation", footer sentence, project on GitHub in the plainest way.

## Claude's calls (correctable)

- Default patient 3 kg term neonate; default circuit ¼″ tubing with a 13 Fr double-lumen cannula.
- Two-node thermal model rather than one node (needed to show circuit and patient temperatures separately) and rather than a distributed model (no data to support it).
- Recirculation as a preset input, not a mechanism.
- Native lung as one parameter (saturated fraction of pulmonary flow), default 0 (full support).
- Prime warmed to bath temperature by default; the cold-prime connection is a scenario.
- Thermal coefficients fixed from geometry before the Mojoli comparison; a fitted variant added only as declared calibration evidence if the first result misses.
- Experiment numbers from the JavaScript engine under Node; Python only plots and cross-checks.
- Light page, same family as the other two simulators.
- Licence: MIT proposed (the other two repositories have none yet).
- Repository name from the pasted plan: `ecmo-physiology-simulator`.

## Left to the builder

Exact parameter values and their sources, chart layout, colour choices within the accessibility rules, the self-test list beyond the minimum above, the wording of the scenarios.
