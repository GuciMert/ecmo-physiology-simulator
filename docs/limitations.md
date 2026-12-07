# Limitations

What the model cannot say, and what the evidence behind it does not cover.

1. **No neonatal thermal measurement.** The thermal comparison is against the aggregate statistics of one adult in-vitro study (Mojoli et al. 2015). No measurement of a neonatal circuit's heat loss, of a neonate's temperature course on ECMO, or of a radiant warmer's contribution during ECMO was found. The neonatal thermal results are therefore model predictions supported by plausibility and by the adult comparison, nothing more.
2. **Estimated coefficients dominate.** The outer heat-transfer coefficient (6–15 W/(m²K)) and the patient's loss coefficient (0.6–2.0 W/K) are estimates from correlations, and with the warmer's power and proportional band they set the width of the thermal intervals (0.1–3.4 K/h for the cooling rate).
3. **Recirculation is not predicted.** The presets come from CFD of one 3 kg atrium at one flow (Rasooli et al. 2021; Jamil et al. 2018, 2020); the clinical range in one neonate was 15–57 % (Clements et al. 2008). The proportional flow dependence is an assumption; van Heijst et al. (2001) give the direction only.
4. **One cannula's pressure–flow relation.** The Origen 13 Fr drainage value was not found; the Avalon relation is used for every preset, and the linear model is not extrapolated beyond the measured 228–762 mL/min range.
5. **Adult-derived body specific heat.** Xu & Rioux (2023) computed 2.98 kJ/(kg K) from adult tissue masses; a neonate's larger water fraction suggests a higher value, which is why the range extends to 3.47.
6. **Prime volume of the ECMO oxygenator.** The Quadrox-iD Pediatric's own prime was not found; the Quadrox-i Pediatric value (81 mL) is used, consistent with the 236 mL circuit volume reported by Vermeer et al. (2023).
7. **Steady-state oxygen balance.** No transient, no oxygen stores, no reflex change of cardiac output or consumption, no fever.
8. **No CO₂ clearance.** The cost of reducing the sweep gas is stated from ELSO, not computed.
9. **No clinical behaviour.** The model does not represent a practitioner's response (adjusting the bath, repositioning the cannula, transfusing); it shows what each response would do, with the limit each meets.
10. **No validation in the FDA sense.** Code verification (self-tests, SciPy cross-check, convergence order) and plausibility evidence exist; bench, in vivo and population validation do not. The verification-validation document says so category by category.
11. **One patient, one circuit.** Defaults describe a 3 kg term neonate on a ¼″ circuit with a pediatric oxygenator and a 13 Fr double-lumen cannula; the registry ranges, not the defaults, bound what the page can represent.

The page carries the sentence "A mathematical model of an idealised circuit and patient, not a basis for clinical decisions" on every screen for these reasons.
