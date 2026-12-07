# Verification and validation

(Full FDA-structured document written in Task 9; this section records the first Mojoli comparison as the design requires: coefficients fixed from geometry before the comparison, result kept whatever it is.)

## Comparison with Mojoli et al. 2015 — first run, coefficients fixed from geometry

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
