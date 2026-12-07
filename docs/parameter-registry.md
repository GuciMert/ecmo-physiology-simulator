# Parameter registry

Generated from `src/params.js` by `node tests/registry_md.js`; do not edit by hand.
Status: *measured* = taken from a measurement or a device specification; *guideline* = an ELSO value or practice; *estimate* = reasoned from geometry or physics, with the reasoning in the last column. *(UQ)* marks parameters sampled over their range in the uncertainty analysis.

| Key | Value | Unit | Range | Status | Source |
|---|---|---|---|---|---|
| `massKg` | 3 | kg | 1.5 – 6 | guideline | Term neonate; Rasooli et al. 2021 model patient 3 kg, BSA 0.2 m2 (doi:10.1016/j.jbiomech.2021.110382) |
| `bloodVolumeMlPerKg` | 85 | mL/kg | 70 – 100 | measured (UQ) | Connelly & Blinman 2018, Semin Perinatol, doi:10.1053/j.semperi.2017.12.004 (85 mL/kg); standard neonatal physiology range 70-100 |
| `cardiacOutputMlPerKgMin` | 200 | mL/kg/min | 150 – 250 | measured (UQ) | Right ventricular output in term neonates: 197 +/- 73 mL/kg/min below the valve (Huang et al. 2023, doi:10.1007/s00431-023-05121-x); median 148-246 (Tsai-Goodman et al. 1999, doi:10.1203/00006450-199911000-00021) — *Total venous return to the right atrium is taken equal to right ventricular output.* |
| `vo2MlPerKgMin` | 6 | mL/kg/min | 4 – 9 | guideline (UQ) | ELSO General Guidelines for all ECLS Cases v1.4 (2017), II.A.2: oxygen delivery of 6 cc/kg/min for neonates |
| `metabolicKcalPerKgDay` | 50 | kcal/kg/day | 42 – 64 | measured (UQ) | Benedict & Talbot 1915 minimum 42 kcal/kg/d (newborns); basal need 55 kcal/kg/d (UTMB nutrition); 64 +/- 13 at 1 month (Thieme 2018, doi:10.1055/s-0038-1675620) |
| `bodyCpJPerKgK` | 2980 | J/(kg K) | 2440 – 3470 | measured (UQ) | Xu & Rioux 2023, mass-weighted mean of adult tissues 2.98 kJ/(kg K), range 2.44-3.39 (doi:10.1080/23328940.2022.2088034); classical 3.47 kept as upper bound — *Adult-derived; a neonate has a larger water fraction, so the true value is likely nearer the upper end.* |
| `patientUA_WPerK` | 1.2 | W/K | 0.6 – 2 | estimate (UQ) | Estimate: BSA 0.2 m2 (Rasooli 2021) x combined convective-radiative coefficient 6 W/(m2 K) for a lightly covered infant in still air — *Dry heat loss only; evaporative loss is not modelled. At 22 C room this gives 18 W, more than the metabolic heat, which is why neonates are nursed under warmers.* |
| `warmerOn` | 1 | 1/0 | 0 – 1 | guideline | Neonates in intensive care are nursed under a servo-controlled radiant warmer or in an incubator (standard NICU practice) |
| `warmerMaxW` | 25 | W | 10 – 40 | estimate | Estimate: radiant warmer irradiance 100-300 W/m2 at the mattress absorbed over ~0.1 m2 projected area — *Upper bound of heat a servo warmer can add to the infant; the warmer is modelled as proportional control with this cap.* |
| `warmerSetC` | 37 | C | 35 – 38 | guideline | ELSO General Guidelines for all ECLS Cases v1.4 (2017), IV.B.5: temperature usually maintained close to 37 C |
| `lungFraction` | 0 | fraction | 0 – 1 | guideline | ELSO General Guidelines for all ECLS Cases v1.4 (2017), IV.B.2c: with no native lung function the mixed blood is the arterial composition (full-support case) |
| `hctPatient` | 0.45 | fraction | 0.25 – 0.65 | estimate | Term neonate haematocrit in the first days commonly 0.45-0.55 (standard physiology); ELSO IV.A.2 keeps haematocrit over 0.40 on ECLS — *A sick neonate before cannulation is taken at the lower end of the normal range.* |
| `mchcGPerDl` | 34 | g/dL | 32 – 36 | measured | Mean corpuscular haemoglobin concentration, standard haematology reference 32-36 g/dL |
| `roomC` | 22 | C | 16 – 30 | estimate | Typical intensive care room temperature — *Not reported in Mojoli et al. 2015; 22 C assumed for both circuits.* |
| `gasInC` | 22 | C | 16 – 30 | estimate | Wall oxygen is dry and at room temperature — *Sweep gas enters dry at room temperature and leaves saturated at blood temperature.* |
| `gasToBloodRatio` | 1 | L gas / L blood | 0 – 10 | guideline | ELSO General Guidelines for all ECLS Cases v1.4 (2017), II.E: sweep gas flow rate equal to the blood flow rate (1:1) for most applications |
| `pumpFlowMlPerKgMin` | 120 | mL/kg/min | 0 – 260 | guideline | ELSO General Guidelines for all ECLS Cases v1.4 (2017), II.A.2: VV blood flows of 120 ml/kg/min for neonates; Rasooli 2021 simulated 120 mL/kg/min — *Upper bound set so that the measured 13 Fr cannula range (762 mL/min) is reachable for a 3 kg neonate; it is a search range, not a clinical value.* |
| `tubingIdInch` | 0.25 | inch | 0.1875 – 0.375 | guideline | ELSO adult and pediatric circuit guideline: patients under 10-15 kg use 1/4 inch tubing; 3/16 inch used in low-prime circuits |
| `tubingLengthM` | 3.75 | m | 2.5 – 4.5 | measured (UQ) | Neonatal 1/4 inch circuit, total length 375 cm, volume 236 mL (Vermeer et al. 2023, ASAIO J, doi:10.1097/MAT.0000000000001878) |
| `tubingWallM` | 0.0015875 | m | 0.001 – 0.0024 | measured | Standard 1/4 x 3/8 inch and 3/16 x 5/16 inch PVC tubing: wall 1/16 inch |
| `oxygenatorPrimeMl` | 81 | mL | 38 – 250 | measured (UQ) | QUADROX-i Pediatric static priming volume 81 mL without arterial filter (FDA K103191); Quadrox-i Neonatal 38-40 mL (K102464) — *The ECMO version QUADROX-iD Pediatric is the same housing; its own prime volume was not found and is taken equal.* |
| `oxygenatorAreaM2` | 0.05 | m2 | 0.03 – 0.08 | estimate | Estimate from the outer housing dimensions of a pediatric oxygenator (about 11 x 9 x 7 cm) — *Outer surface exposed to room air, used for the heat loss to the room; not the membrane area.* |
| `pumpHeadPrimeMl` | 32 | mL | 20 – 50 | measured | Rotaflow centrifugal pump head 32 mL (Vermeer et al. 2023, doi:10.1097/MAT.0000000000001878) |
| `pumpHeadAreaM2` | 0.01 | m2 | 0.005 – 0.02 | estimate | Estimate from the Rotaflow head outer dimensions — *Small contribution to the room loss.* |
| `heatExchangerPrimeMl` | 0 | mL | 0 – 60 | measured | QUADROX-iD Pediatric has an integrated heat exchanger (FDA K100278); no separate device in the circuit |
| `otherPrimeMl` | 20 | mL | 0 – 60 | estimate | Estimate: cannula, connectors, bridge and sampling ports — *Total with tubing, oxygenator and pump head is 252 mL, close to the reported 236 mL circuit.* |
| `hExtWPerM2K` | 10 | W/(m2 K) | 6 – 15 | estimate (UQ) | Estimate: natural convection 4-8 W/(m2 K) (1.32 (dT/D)^0.25 for tubes, 1.42 (dT/L)^0.25 for housings at dT 13 K) plus radiation about 5.7 W/(m2 K) at 300 K — *Fixed from geometry before the Mojoli comparison, as the design requires.* |
| `heOn` | 1 | 1/0 | 0 – 1 | guideline | ELSO General Guidelines for all ECLS Cases v1.4 (2017), II.G: a heat exchanger is needed to control blood and patient temperature |
| `heEffectiveness` | 0.45 | fraction | 0.3 – 0.6 | measured (UQ) | Heat exchanger performance factor of the Quadrox-i Neonatal 47.6 +/- 11.6 %, 36.4 % at 1.42 L/min (Ginther et al. 2013, Perfusion, doi:10.1177/0267659113475694) — *Performance factor = (outlet - inlet) / (water - inlet); applied to the whole circuit node.* |
| `bathC` | 37 | C | 30 – 40 | guideline | ELSO General Guidelines for all ECLS Cases v1.4 (2017), II.G: water bath maintained below 40 C, usually at 37 C |
| `primeC` | 37 | C | 15 – 40 | guideline | ELSO General Guidelines for all ECLS Cases v1.4 (2017), II.F: before attaching the circuit the water bath is turned on to warm the fluid |
| `primeHct` | 0.35 | fraction | 0 – 0.45 | guideline | ELSO General Guidelines for all ECLS Cases v1.4 (2017), II.F: for infants packed red cells are added to bring the prime haematocrit to 30-40 (0.35 used); a crystalloid prime is 0 |
| `ratedFlowLPerMin` | 2.8 | L/min | 1.5 – 2.8 | measured | QUADROX-iD Pediatric blood flow range 0.2-2.8 L/min (FDA K100278); Quadrox-i Neonatal 1.5 L/min — *Manufacturer maximum flow used as ELSO rated flow (75 % to 95 % saturation).* |
| `outletSat` | 0.95 | fraction | 0.9 – 1 | guideline | ELSO General Guidelines for all ECLS Cases v1.4 (2017), II.D: at rated flow the outlet is 95 % saturated; below it usually 100 % |
| `outletPo2MmHg` | 500 | mmHg | 100 – 650 | guideline | ELSO General Guidelines for all ECLS Cases v1.4 (2017), IV.B.2c: infusion blood typically PO2 500 mmHg |
| `oxygenatorDropMmHgPerLPerMin` | 25 | mmHg per L/min | 15 – 55 | estimate | Quadrox-i Neonatal 53 mmHg per L/min (Ginther et al. 2013, doi:10.1177/0267659113475694); Quadrox-i Pediatric transmembrane gradient 10-60 mmHg over 0.2-2.8 L/min (Melchior et al. 2012, doi:10.1177/0267659112450059) — *The pediatric device has about half the resistance of the neonatal one; 25 used.* |
| `satTarget` | 0.8 | fraction | 0.7 – 0.95 | guideline | ELSO General Guidelines for all ECLS Cases v1.4 (2017), IV.A.1: for VV access adequate support is arterial saturation greater than 80 % |
| `recircFraction` | 0.15 | fraction | 0 – 0.6 | measured (UQ) | CFD at 120 mL/kg/min in a 3 kg atrium: Avalon Elite 13 Fr 0.15, Origen 13 Fr 0.38 (Rasooli et al. 2021); Origen malpositioned 0.39 +/- 0.04 (Jamil et al. 2020, doi:10.1177/0267659119874697); clinical neonate 0.34, range 0.15-0.57 (Clements et al. 2008, doi:10.1051/ject/200840184) |
| `recircQrefLPerMin` | 0.36 | L/min | 0.1 – 1 | measured | Flow at which the CFD recirculation fractions were computed: 120 mL/kg/min x 3 kg (Rasooli et al. 2021) — *Recirculation is scaled in proportion to flow about this reference, because van Heijst et al. 2001 (doi:10.1097/00002480-200107000-00015) found the fraction rising with flow from 50 to 150 mL/kg/min without giving a slope.* |
| `cannulaFlowAt100MmHgLPerMin` | 0.691 | L/min | 0.3 – 1.2 | measured | Avalon Elite 13 Fr drainage lumen, flow at 100 mmHg (UM number) 0.691 L/min (Paulsen et al. 2013, doi:10.1097/MAT.0b013e3182746401, table seen in a secondary copy) — *The Origen 13 Fr drainage value was not seen; the Avalon pressure-flow relation is used for every cannula preset.* |
| `returnFlowAt100MmHgLPerMin` | 0.449 | L/min | 0.2 – 1 | measured | Avalon Elite 13 Fr infusion lumen 0.449 L/min at 100 mmHg (Paulsen et al. 2013); flow range 228-762 mL/min in a neonatal circuit (Qiu et al. 2011, doi:10.1111/j.1525-1594.2011.01340.x) |
| `cannulaMaxFlowLPerMin` | 0.762 | L/min | 0.3 – 1.5 | measured | Avalon Elite 13 Fr in a neonatal circuit with human blood: flow range 228-762 mL/min over 1750-3750 rpm (Qiu et al. 2011, doi:10.1111/j.1525-1594.2011.01340.x) — *Upper end of the measured range, used as the cannula flow limit; the linear pressure model is not extrapolated beyond it.* |
| `suctionLimitMmHg` | -300 | mmHg | -400 – -100 | guideline | ELSO General Guidelines for all ECLS Cases v1.4 (2017), II.C.1: inlet pressure should not exceed minus 300 mmHg |
| `outletLimitMmHg` | 400 | mmHg | 200 – 500 | guideline | ELSO General Guidelines for all ECLS Cases v1.4 (2017), II.C.2: outlet pressure should not exceed 400 mmHg |
| `rapMmHg` | 5 | mmHg | 0 – 15 | guideline | ELSO General Guidelines for all ECLS Cases v1.4 (2017), IV.B.4: right atrial pressure kept in the range 5-10 mmHg; Qiu et al. 2011 bench 4-5 mmHg |
| `bloodRhoKgPerM3` | 1050 | kg/m3 | 1040 – 1060 | measured | IT IS Foundation tissue properties database, blood density 1050 kg/m3 |
| `bloodCpJPerKgK` | 3617 | J/(kg K) | 3500 – 3800 | measured | IT IS Foundation tissue properties database, blood heat capacity 3617 J/(kg K) |
| `gasRhoKgPerM3` | 1.31 | kg/m3 | 1.2 – 1.43 | measured | Oxygen at 1 atm: 1.43 kg/m3 at 0 C, 1.31 at 25 C (ideal gas) |
| `gasCpJPerKgK` | 918 | J/(kg K) | 900 – 1010 | measured | Oxygen cp 918 J/(kg K) at 25 C; air 1005 |
| `latentHeatJPerKg` | 2410000 | J/kg | 2380000 – 2450000 | measured | Latent heat of vaporisation of water 2.41 MJ/kg at 37 C (steam tables) |
| `pvcKWPerMK` | 0.16 | W/(m K) | 0.13 – 0.2 | measured | Thermal conductivity of plasticised PVC 0.13-0.20 W/(m K) |
| `adultTubingIdInch` | 0.375 | inch | 0.375 – 0.375 | measured | PLS set uses 3/8 inch tubing (Getinge product description) |
| `adultTubingWallM` | 0.0024 | m | 0.0016 – 0.0032 | measured | Standard 3/8 x 9/16 inch PVC tubing: wall 3/32 inch |
| `adultTubingLengthM` | 4 | m | 3 – 6 | estimate | Estimate for a pre-connected PLS set including the bridge — *Not stated in Mojoli et al. 2015.* |
| `adultOxygenatorAreaM2` | 0.1 | m2 | 0.06 – 0.15 | estimate | Estimate from Quadrox PLS housing dimensions (about 15 x 15 x 10 cm) — *Outer surface, not the 1.8 m2 membrane.* |
| `adultPumpHeadAreaM2` | 0.02 | m2 | 0.01 – 0.04 | estimate | Estimate from the Rotaflow head and holder — *Small contribution.* |
| `adultRoomC` | 22 | C | 18 – 26 | estimate | Laboratory room temperature — *Not reported in Mojoli et al. 2015.* |
| `adultUAFitFactor` | 1 | factor | 0.3 – 3 | estimate | Multiplier on the geometry-derived room loss of the adult circuit; 1 = no fit — *Set to a value other than 1 only in the declared calibrated variant of the Mojoli comparison (FDA category 2 evidence).* |
