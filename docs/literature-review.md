# Literature review

What each source is, how far it was read, and what the model takes from it. Sources read in full are marked *full text*; others *abstract* or *secondary*. Values taken from a source are in `docs/parameter-registry.md` with the same citation. Nothing here is from memory: every entry was opened in December 2026.

## Guidelines and frameworks

**ELSO. General Guidelines for all ECLS Cases, version 1.4, August 2017.** *Full text (PDF supplied).* Used for: oxygen delivery requirement 6 mL/kg/min for neonates and VV flows of 120 mL/kg/min (II.A.2); the definition of rated flow, 75 % to 95 % saturation at Hb 12 (II.D); sweep gas 1:1 (II.E); priming and the addition of red cells for infants to a haematocrit of 30–40 (II.F); water bath below 40 °C, usually 37 °C (II.G); pump inlet limit −300 mmHg and outlet 400 mmHg (II.C); tubing flows at 100 mmHg per metre, 3/16″ 1.2, ¼″ 2.5, 3/8″ 5, ½″ 10 L/min (II.J); the VV support criterion of arterial saturation above 80 % (IV.A.1); the mixing description of VV infusion and venous blood, and the statement that with no native lung function the mixed composition is the arterial one (IV.B.2c); right atrial pressure 5–10 mmHg (IV.B.4); temperature kept near 37 °C and the water bath switched off on battery (IV.B.5, IV.A.5d); the circuit's prime volume doubling or tripling the blood volume (IV.B.4).

**ELSO 2025 Narrative Guideline on ECMO Training and Continuing Education.** Moore et al., ASAIO J 2026;72:274–283, doi:10.1097/MAT.0000000000002686. *Full text (PDF supplied).* Used for the framing of the scenarios (briefing, simulation, debriefing, assessment), the place of simulation in ECMO education, and the link to the author's human-factors work. No numbers are taken from it.

**FDA. Assessing the Credibility of Computational Modeling and Simulation in Medical Device Submissions. Guidance, 17 November 2023.** *Full text (PDF supplied).* Structures `docs/verification-validation.md`: question of interest, context of use, model risk, the eight evidence categories, adequacy assessment. Its distinction between calibration (category 2) and validation (categories 3–5) governs how the Mojoli comparison is described.

## Thermal

**Mojoli F, Bianzina S, Caneva L, et al. Temperature monitoring during ECMO: an in vitro study.** Intensive Care Med Exp 2015;3(Suppl 1):A506, doi:10.1186/2197-425X-3-S1-A506. *Full text (two-page poster abstract, PDF supplied).* Experiment A: Rotaflow PLS circuit at 36 combinations of blood flow 1/3/5 L/min, gas flow 0/5/10 L/min and set temperature 36–39 °C; heat dispersion taken as the heat-exchanger power at steady state: 58 ± 12 W, range 37.5–90 W; dependent on gas flow and temperature (p < 0.001), not on blood flow (p = 0.9). Experiment B: at ΔT = 0 between patient and circuit set points the exchanger supplied 49 ± 7 W (range 40–55). Only aggregate statistics and two scatter figures are published; room temperature, tubing length and gas inlet conditions are not stated. Used as the comparison point for the thermal model; the figures' points were not digitised.

**Ginther RM, Gorney R, Cruz R. A clinical evaluation of the Maquet Quadrox-i Neonatal oxygenator with integrated arterial filter.** Perfusion 2013;28:194–199, doi:10.1177/0267659113475694. *Abstract.* Heat exchanger performance factor 47.6 ± 11.6 %, 36.4 % at 1.42 L/min; pressure drop 53.3 ± 15.5 mmHg per L/min; prime 40 mL; rated flow 1.5 L/min.

**Melchior RW, Schiavo K, Frey T, et al. Evaluation of the Maquet Neonatal and Pediatric Quadrox I with an integrated arterial line filter during cardiopulmonary bypass.** Perfusion 2012;27:399–406, doi:10.1177/0267659112450059. *Abstract.* Transmembrane gradient 10–40 mmHg (neonatal) and 10–60 mmHg (pediatric) within the recommended flow range.

**Xu X, Rioux TP, Castellani MP. The specific heat of the human body is lower than previously believed.** Temperature 2023;10:235–239, doi:10.1080/23328940.2022.2088034. *Abstract and tables (PMC).* Mass-weighted specific heat 2.98 kJ/(kg K), range 2.44–3.39, against the classical assumed 3.47. Adult tissue masses; used with its range as the neonate's body specific heat.

**Benedict FG, Talbot FB (1915), summarised in the UNU Food and Nutrition Bulletin chapter on basal metabolism in infants.** *Secondary.* Minimum heat production of newborn infants 42 kcal/kg/day. With the UTMB nutrition teaching value of 55 kcal/kg/day for basal needs and the term-infant REE of 64 ± 13 kcal/kg/day at one month (doi:10.1055/s-0038-1675620, *abstract*), gives the 42–64 range around 50 kcal/kg/day.

**FDA 510(k) summaries K103191 (Quadrox-i Pediatric, 81 mL without filter, 0.2–2.8 L/min), K102464 (Quadrox-i Neonatal, 38–40 mL, gas exchange 0.38 m², heat exchange 0.07 m²), K100278 (Quadrox-iD Pediatric, integrated heat exchanger, 0.2–2.8 L/min).** *Full summaries.* Prime volumes and rated flows.

## Recirculation and oxygen

**Rasooli R, Jamil M, Rezaeimoghaddam M, et al. Hemodynamic performance limits of the neonatal double-lumen cannula.** J Biomech 2021;121:110382, doi:10.1016/j.jbiomech.2021.110382. *Full text (PMC9750623).* CFD of the 13 Fr Avalon Elite and Origen cannulas in a 3 kg neonate's right atrium at 120 mL/kg/min with a 50/50 SVC/IVC split: recirculation 15 % (Avalon) and 38 % (Origen); IVC capture 80 % and 40 %; SVC capture 94 %; clinical target below 20 % (Locker et al. 2003). Solver validated against the FDA nozzle benchmark and PIV. The two recirculation presets come from here.

**Jamil M, Rezaeimoghaddam M, Cakmak B, et al. Patient-specific atrial hemodynamics of a double lumen neonatal cannula in correct caval position.** Artif Organs 2018;42:401–409, doi:10.1111/aor.13127. *Abstract; methods as summarised in Rasooli 2021.* 38 % of oxygenated blood lost to atrial recirculation for the 13 Fr Origen cannula in correct position; the boundary conditions reused by Rasooli 2021.

**Jamil M, Rezaeimoghaddam M, Cakmak B, et al. Hemodynamics of neonatal double lumen cannula malposition.** Perfusion 2020;35:306–315, doi:10.1177/0267659119874697. *Abstract.* Malpositioned 13 Fr Origen cannula: recirculation 39 ± 4 %, up to 42 %; IVC capture 48 ± 8 %. The malposition preset.

**Clements D, Primmer J, Ryman P, et al. Measurements of recirculation during neonatal veno-venous ECMO: clinical application of the ultrasound dilution technique.** J Extra Corpor Technol 2008;40:184–187, doi:10.1051/ject/200840184. *Abstract.* One 2.8 kg neonate, 86 measurements over 12 days: mean recirculation 34.3 %, range 15–57 %; position changes altered it. Used as the clinical range against which the presets are shown.

**van Heijst AF, van der Staak FH, de Haan AF, et al. Recirculation in double lumen catheter veno-venous ECMO measured by an ultrasound dilution technique.** ASAIO J 2001;47:372–376, doi:10.1097/00002480-200107000-00015. *Abstract.* Nine lambs at 50–150 mL/kg/min: recirculation rose with flow by every method. The slope is not given, so the model scales recirculation in proportion to flow about the CFD reference and says so.

**Skarsgard ED, Salt DR, Lee SK; ELSO Registry. Venovenous ECMO in neonatal respiratory failure: does routine, cephalad jugular drainage improve outcome?** J Pediatr Surg 2004;39:672–676, doi:10.1016/j.jpedsurg.2004.01.033. *Abstract.* 2,379 double-lumen-only against 92 with an added cephalad cannula: comparable survival, complications and conversion. Cited as the limit of the "second cannula" alternative.

**Huang J, Singh Y, Adie M, et al. Effect of assessing velocity time integral at different locations across ventricular outflow tracts when calculating cardiac output in neonates.** Eur J Pediatr 2023;182:4433–4441, doi:10.1007/s00431-023-05121-x. *Abstract and Table 3.* Right ventricular output in 41 term neonates 197 ± 73 mL/kg/min (below the valve). **Tsai-Goodman B, et al.** Pediatr Res 1999;46:621–625, doi:10.1203/00006450-199911000-00021, *abstract*: median right ventricular output 148–246 mL/kg/min. Cardiac output default 200, range 150–250.

**Paulsen MJ, Orizondo R, Le D, Rojas-Pena A, Bartlett RH. A simple, standard method to characterize pressure/flow performance of vascular access cannulas.** ASAIO J 2013;59:24–29, doi:10.1097/MAT.0b013e3182746401. *Abstract; the cannula table seen in a secondary copy.* Flow at 100 mmHg ("UM number"): Avalon Elite 13 Fr infusion lumen 0.449 L/min, drainage lumen 0.691 L/min; Origen 13 Fr infusion 0.294 L/min (drainage value not seen).

**Qiu F, Lu CK, Palanzo D, et al. Hemodynamic evaluation of the Avalon Elite bi-caval dual lumen cannulae.** Artif Organs 2011;35:1048–1051, doi:10.1111/j.1525-1594.2011.01340.x. *Abstract.* 13 Fr cannula in a neonatal circuit with human blood at 37 °C: flow 228–762 mL/min over 1750–3750 rpm; infusion-side pressure drop above the drainage side; pseudo-atrium at 4–5 mmHg.

**Perfusion 2023 review of the Fick principle in ECMO** (doi:10.1177/02676591211055971). *Abstract.* The recirculation identity R = (S_pre − S_v)/(S_post − S_v) and the Fick quantification of oxygen delivery in VV-ECMO, used as self-test identities.

## Prime and haemodilution

**Connelly J, Blinman T. Special equipment considerations for neonatal ECMO.** Semin Perinatol 2018;42:89–95, doi:10.1053/j.semperi.2017.12.004. *Abstract and the opening of the full text.* Standard ¼″ neonatal circuit primed with 400 mL of blood; blood volume about 85 mL/kg; the comparison of circuit volume with the 3.2 kg infant's blood volume.

**Vermeer H, de Jong SF, Koers EJ, et al. Hemostatic complications during neonatal ECMO: roller pump and centrifugal pump driven circuits.** ASAIO J 2023;69:618–624, doi:10.1097/MAT.0000000000001878. *Methods section (PMC10226466).* Neonatal ¼″ circuit with a Quadrox-iD Pediatric oxygenator and a Rotaflow head (32 mL): total length 375 cm, volume 236 mL.

**Nishinaka T, et al. Early experience with low-prime (99 ml) ECMO support in children.** ASAIO J 2006;52:110–114, doi:10.1097/01.mat.0000178960.76823.c7. *Abstract.* Conventional pediatric circuit 260 mL requiring a blood prime; low-prime circuit 99 mL primed without donor blood. The low-prime scenario's circuit volume.

**Merkle F, Boettcher W, Schulz F, et al. Perfusion technique for nonhaemic cardiopulmonary bypass prime in neonates and infants under 6 kg.** Perfusion 2004;19:229–237, doi:10.1191/0267659104pf744oa. *Abstract.* Prime reduced from 300 to 190 mL by shortening and downsizing lines; haematocrit on bypass 17–29 % (mean 22.5 %) without donor blood. Cited for what a crystalloid prime does to haematocrit in a 3–6 kg patient.

**Buck ML. Pharmacokinetic changes during ECMO: implications for drug therapy of neonates.** Clin Pharmacokinet 2003;42:403–417, doi:10.2165/00003088-200342050-00001. *Abstract.* Increased volume of distribution from the circuit prime; mentioned in one sentence, not modelled.

## Physical constants

IT'IS Foundation tissue properties database (blood density 1050 kg/m³, heat capacity 3617 J/(kg K)); steam tables (latent heat 2.41 MJ/kg at 37 °C); ideal-gas oxygen (1.31 kg/m³ at 25 °C, cp 918 J/(kg K)); plasticised PVC conductivity 0.13–0.20 W/(m K); standard PVC tubing wall thicknesses. *Reference values, not checked against a primary measurement.*

## Not found

- The Quadrox-iD Pediatric's own prime volume (the Quadrox-i Pediatric value, 81 mL, is used).
- The drainage-lumen flow of the Origen 13 Fr cannula at 100 mmHg.
- A measured slope of recirculation against flow for a neonatal double-lumen cannula.
- Room temperature, tubing length and gas inlet temperature of the Mojoli circuit.
- A measured heat-loss coefficient for an ECMO circuit's tubing and housings (estimated from free-convection and radiation correlations).
