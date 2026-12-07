# Neonatal ECMO Simulator

Heat, recirculation and prime in a 3 kg neonate on venovenous ECMO: one scale problem, three consequences. An interactive mathematical model that runs in the browser, with a sourced parameter registry, self-tests, an independent Python cross-check, reproducible experiments and FDA-framed verification documents.

**Live page:** https://gucimert.github.io/ecmo-physiology-simulator/ (GitHub Pages, served from `index.html` at the root)

![First screen](docs/screenshots/first-screen.png)

## What it shows

In an adult the extracorporeal circuit is small next to the patient. In a 3 kg neonate the prime volume is about the blood volume, the circuit loses several times the heat the neonate makes, and the pump takes most of the venous return. The page computes three consequences and, for each, the alternatives practitioners use and where each runs out:

1. **Heat.** A two-node energy balance (patient, circuit) with loss to the room, loss to the sweep gas, a heat exchanger bounded by a water bath below 40 °C, and a servo radiant warmer. Compared with the in-vitro measurements of Mojoli et al. (2015) at adult conditions.
2. **Recirculation and oxygen.** A steady-state Fick balance with a double-lumen cannula's recirculation (presets from CFD of a neonatal atrium), effective flow, the ELSO 80 % target and the pressure and flow limits of a 13 Fr cannula.
3. **Prime and haematocrit.** Conservation of red-cell mass at connection for crystalloid, red-cell-added and low-prime circuits, coupled to the oxygen balance.

Six scenarios (heat exchanger off, power failure on battery, unwarmed prime, crystalloid prime, malpositioned cannula, low-prime circuit), an uncertainty analysis over the parameter ranges, a self-test table, the parameter registry and the references are all on the page. Every section is closed by default: title, one sentence, live result; details on click.

The page is made for nurses in training as much as for engineers. The circuit moves at the pump's pace, the lamp brightens with the warmer power and the neonate's skin tint follows its temperature. Settings can be changed while the clock runs: the run continues from that moment and the change is marked on the temperature chart, so a bedside sequence can be played through, such as the water bath failing at 20 min, the warmer at 40 min and both restored at 60 min. The answer panel also gives the time to 36 °C if the bath failed now.

![An intervention sequence on the temperature chart](docs/screenshots/intervention.png)

The page carries on every screen: *A mathematical model of an idealised circuit and patient, not a basis for clinical decisions.*

## Repository

```
index.html            the built page (open it in a browser; no server, no network)
model.js              the engine: pure functions, no state, no dependencies
src/                  params.js (parameter registry), body.html, styles.css, app.js, fonts
build.py              concatenates src/ into index.html (refuses hard-coded numbers in live spans)
make_fonts.py         embeds the fonts in src/fonts/ as base64 (SIL Open Font License)
tests/                Node tests, golden snapshot, SciPy cross-check, Chrome browser checks, screenshots
experiments/          run_all.sh: engine → CSV (Node), CSV → PNG (Python); outputs in experiments/out/
docs/                 literature-review, mathematical-model, model-assumptions, parameter-registry,
                      verification-validation (FDA 2023 structure), limitations, experiments/, screenshots/
```

## Running the checks

Requirements: Node 18+, Python 3.10+ with NumPy, SciPy and matplotlib; Google Chrome and Python Playwright for the browser checks.

```
sh tests/run_all.sh          # registry, engine, self-tests, golden snapshot, cross-check, build, browser checks
sh experiments/run_all.sh    # the six experiments and their figures
python3 build.py             # rebuild index.html from src/
node tests/registry_md.js    # regenerate docs/parameter-registry.md from src/params.js
```

Results of the last full run (6 December 2026, Chrome, Node 22, SciPy 1.18): 118 registry checks, 25 thermal, 35 oxygen, 25 prime, 212 self-test and 50 golden assertions passed; cross-check differences at most 2.9 × 10⁻⁶ K and 2 × 10⁻¹⁶ in saturation over 13 parameter sets; 51 browser checks passed. See `tests/validation.json` and `docs/verification-validation.md`.

## Publishing on GitHub Pages

Settings → Pages → *Deploy from a branch* → branch `main`, folder `/ (root)`. The page is a single file with the fonts embedded, so nothing else is needed.

## Sources

ELSO General Guidelines for all ECLS Cases v1.4 (2017); ELSO 2025 Narrative Guideline on ECMO Training (Moore et al., ASAIO J 2026); FDA, Assessing the Credibility of Computational Modeling and Simulation in Medical Device Submissions (2023); Mojoli et al. 2015; Rasooli et al. 2021; Jamil et al. 2018, 2020; Clements et al. 2008; van Heijst et al. 2001; Skarsgard et al. 2004; Paulsen et al. 2013; Qiu et al. 2011; Huang et al. 2023; Tsai-Goodman et al. 1999; Connelly & Blinman 2018; Vermeer et al. 2023; Nishinaka et al. 2006; Merkle et al. 2004; Buck 2003; Ginther et al. 2013; Melchior et al. 2012; Xu & Rioux 2023; FDA 510(k) summaries K103191, K102464, K100278. How far each was read is in `docs/literature-review.md`; every number's source is in `docs/parameter-registry.md`.

## Related projects

Part of a portfolio of browser-based medical simulations: the [Hospital Airflow Simulator](https://github.com/GuciMert/Hospital-Airflow-Simulator) (isolation room and anteroom) and the [Infusion Pump Simulator](https://github.com/GuciMert/infusion-pump-simulator) (usability pilot).

## Licence

MIT (see `LICENSE`). Fonts: Fira Sans and Literata under the SIL Open Font License (`src/fonts/`).
