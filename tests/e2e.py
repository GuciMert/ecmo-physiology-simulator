#!/usr/bin/env python3
"""Browser checks of the built page in the installed Google Chrome (Playwright)."""
import os, re, sys, time
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
URL = 'file://' + os.path.join(HERE, '..', 'index.html')
passed = failed = 0
def check(cond, what):
    global passed, failed
    if cond: passed += 1; print('  ok   ' + what)
    else: failed += 1; print('  FAIL ' + what)

NUM = re.compile(r'^-?[\d.]+$')
def is_num(s):
    return bool(NUM.match(s.strip().replace('−', '-').replace(',', '')))

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.wait_for_timeout(1500)
    check(not errors, 'no console errors' + ('' if not errors else ': ' + '; '.join(errors)[:300]))

    # live labels numeric
    live = page.eval_on_selector_all('.live', 'els => els.map(e => [e.id, e.textContent])')
    empty = [i for i, t in live if i and t.strip() == '']
    check(len(live) > 80 and not empty, '%d live labels filled' % len(live) + ('' if not empty else ', empty: ' + ', '.join(empty[:10])))
    numeric_ids = ['lblTp', 'lblTc', 'lblSa', 'lblSv', 'lblHct', 'lblQ', 'hCool', 'hSa', 'hHct', 'rTp', 'wHe', 'aBath', 'sOxSa', 'sPrHct']
    bad = [i for i in numeric_ids if not is_num(page.text_content('#' + i))]
    check(not bad, 'numeric labels are numbers' + ('' if not bad else ': ' + ', '.join(bad)))

    # contents list: 11 links that open their section
    links = page.eval_on_selector_all('#contents a', 'as => as.map(a => a.getAttribute("href"))')
    check(len(links) == 11, '%d contents links' % len(links))
    ok = True
    for href in links:
        page.click('#contents a[href="%s"]' % href)
        page.wait_for_timeout(50)
        ok = ok and page.eval_on_selector(href, 'd => d.open === true')
    check(ok, 'every contents link opens its section')

    # self-test table all pass
    fails = page.eval_on_selector_all('#selfTestRows .bad-text', 'els => els.length')
    rows = page.eval_on_selector_all('#selfTestRows tr', 'els => els.length')
    check(rows >= 15 and fails == 0, 'self-test table: %d rows, %d failures' % (rows, fails))

    # scenarios change a reading
    base = page.text_content('#rTp'), page.text_content('#sOxSa'), page.text_content('#sPrHct')
    changed = []
    for sid in ['heOff', 'batteryBathOff', 'coldPrime', 'crystalloidVsBlood', 'malposition', 'lowPrime']:
        page.click('#scenarios button[data-id="%s"]' % sid)
        page.wait_for_timeout(400)
        now = page.text_content('#rTp'), page.text_content('#sOxSa'), page.text_content('#sPrHct'), page.text_content('#lblTc')
        changed.append(sid if (now[0] != base[0] or now[1] != base[1] or now[2] != base[2] or sid == 'coldPrime') else None)
        check(page.text_content('#sScenario').strip() != '', sid + ' named in the scenario section')
        page.click('#btnDefaults'); page.wait_for_timeout(300)
    missing = [s for s in ['heOff', 'batteryBathOff', 'coldPrime', 'crystalloidVsBlood', 'malposition', 'lowPrime'] if s not in changed]
    check(not missing, 'each scenario changes a reading' + ('' if not missing else ' (no change: ' + ', '.join(missing) + ')'))
    # cold prime: the run starts with the circuit at room temperature (read from the export, which does not depend on the clock)
    page.click('#scenarios button[data-id="coldPrime"]'); page.wait_for_timeout(300)
    with page.expect_download() as dl:
        page.click('#btnCsv')
    first = [l for l in open(dl.value.path()).read().split('\n') if l and not l.startswith('#') and not l.startswith('t_s')][0].split(',')
    check(abs(float(first[2]) - 22) < 1e-3, 'cold prime starts the circuit at %s °C' % first[2])
    page.click('#btnDefaults'); page.wait_for_timeout(300)

    # invalid input keeps the value
    before = page.text_content('#lblMass')
    page.fill('#massKg', 'abc'); page.wait_for_timeout(200)
    msg = page.text_content('#inputMsg')
    check('not a number' in msg and page.text_content('#lblMass') == before, 'non-numeric mass refused with a message, value kept')
    page.fill('#massKg', ''); page.wait_for_timeout(200)
    check('Empty' in page.text_content('#inputMsg') and page.text_content('#lblMass') == before, 'empty mass refused, value kept')
    page.fill('#massKg', '1,000'); page.wait_for_timeout(200)
    check('not a number' in page.text_content('#inputMsg') and page.text_content('#lblMass') == before, 'a thousands separator is refused, value kept')
    page.fill('#massKg', '3,5'); page.wait_for_timeout(200)
    check(page.text_content('#lblMass') == '3.5', 'a decimal comma is read (%s)' % page.text_content('#lblMass'))
    page.fill('#massKg', '3'); page.wait_for_timeout(200)
    check(page.text_content('#inputMsg').strip() == '', 'message cleared after a valid value')
    page.fill('#pumpFlowMlPerKgMin', '0'); page.wait_for_timeout(300)
    check('no bath setting' in page.text_content('#aBathLimit') and page.text_content('#aBath').strip() == '–', 'pump stopped: bath search reports that no setting reaches 37 (%s)' % page.text_content('#aBathLimit'))
    page.fill('#pumpFlowMlPerKgMin', '120'); page.wait_for_timeout(300)

    # clamp note
    page.fill('#bathC', '45'); page.wait_for_timeout(300)
    check('bathC' in page.text_content('#clampNote') and page.text_content('#lblBath').strip() == '40.0', 'bath 45 clamped to 40 with a note')
    page.fill('#bathC', '37'); page.wait_for_timeout(300)
    check(page.text_content('#clampNote').strip() == '', 'clamp note cleared')

    # clock runs, pause stops it, reset returns to zero
    page.click('#btnDefaults'); page.wait_for_timeout(300)
    page.click('#btnReset'); page.wait_for_timeout(1500)
    t1 = page.text_content('#lblT')
    check(t1.strip() != '0:00 h', 'clock advances (%s after 1.5 s)' % t1.strip())
    page.click('#btnPause'); page.wait_for_timeout(300); t2 = page.text_content('#lblT'); page.wait_for_timeout(700); t3 = page.text_content('#lblT')
    check(t2 == t3 and page.text_content('#btnPause') == 'Resume', 'pause stops the clock')
    page.click('#btnReset'); page.wait_for_timeout(100)
    check(page.text_content('#lblT').strip() == '0:00 h' and page.text_content('#btnPause') == 'Pause', 'reset returns to t = 0 and resumes')

    # CSV export
    with page.expect_download() as dl:
        page.click('#btnCsv')
    path = dl.value.path()
    head = open(path).read().split('\n')
    data_lines = [l for l in head if l and not l.startswith('#')]
    check(data_lines and data_lines[0].startswith('t_s,Tp_C,Tc_C') and len(data_lines) > 100, 'CSV has a header row and %d data rows' % (len(data_lines) - 1))
    page.fill('#bathC', '45'); page.wait_for_timeout(300)
    with page.expect_download() as dl:
        page.click('#btnCsv')
    bath_line = [l for l in open(dl.value.path()).read().split('\n') if l.startswith('# bathC,')]
    check(bath_line and bath_line[0].startswith('# bathC,40,'), 'CSV records the clamped bath (%s)' % (bath_line[0] if bath_line else 'missing'))
    page.fill('#bathC', '37'); page.wait_for_timeout(300)

    # alternatives name the value actually used, and the limit that binds
    check(0 < float(page.text_content('#aShortW')) < float(page.text_content('#aWarm')), 'a shorter circuit needs less warmer power (%s of %s W)' % (page.text_content('#aShortW'), page.text_content('#aWarm')))
    check(float(page.text_content('#aShortM')) == 2.5 and float(page.text_content('#aInsulH')) == 6, 'alternatives print the clamped length (%s m) and coefficient (%s)' % (page.text_content('#aShortM'), page.text_content('#aInsulH')))
    page.select_option('#cannula', '0.38'); page.wait_for_timeout(400)
    check('recirculation' in page.text_content('#oNeed'), 'Origen preset: target limited by recirculation (%s)' % page.text_content('#oNeed').strip()[:80])
    page.click('#btnDefaults'); page.wait_for_timeout(300)
    page.click('#scenarios button[data-id="batteryBathOff"]'); page.wait_for_timeout(400)
    with page.expect_download() as dl:
        page.click('#btnCsv')
    rows = [l.split(',') for l in open(dl.value.path()).read().split('\n') if l and not l.startswith('#') and not l.startswith('t_s')]
    drop = float(rows[0][1]) - float(rows[-1][1])
    check(abs(drop - float(page.text_content('#aWarmCool'))) < 0.06, 'battery cooling rate %s K/h matches the exported 1 h run (drop %.2f K)' % (page.text_content('#aWarmCool').strip(), drop))
    page.click('#btnDefaults'); page.wait_for_timeout(300)

    # layout: first screen height and no horizontal overflow
    h = page.evaluate('document.querySelector(".first").getBoundingClientRect().bottom')
    check(h <= 840, 'first screen bottom at %.0f px (limit 840) at 1280x900' % h)
    for w in (1024, 1280, 1440, 1920):
        page.set_viewport_size({'width': w, 'height': 900}); page.wait_for_timeout(100)
        over = page.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth')
        check(not over, 'no horizontal overflow at %d px' % w)

    # sections flag bad results in red when closed
    page.set_viewport_size({'width': 1280, 'height': 900})
    page.click('#btnDefaults'); page.wait_for_timeout(300)
    page.select_option('#cannula', '0.42'); page.wait_for_timeout(300)
    cls = page.get_attribute('#sOxFlag', 'class')
    check('bad' in cls, 'oxygen section flagged when the target is missed (%s)' % cls)

    check(not errors, 'still no console errors at the end' + ('' if not errors else ': ' + '; '.join(errors)[:300]))

    # sliders drive the same inputs
    page.evaluate("(() => { const r = document.getElementById('massKgR'); r.value = '4'; r.dispatchEvent(new Event('input', {bubbles: true})); })()"); page.wait_for_timeout(300)
    check(page.text_content('#lblMass') == '4.0' and page.input_value('#massKg') == '4', 'mass slider sets the mass to 4 kg (%s, text %s)' % (page.text_content('#lblMass'), page.input_value('#massKg')))
    page.fill('#massKg', '3'); page.wait_for_timeout(300)
    check(page.input_value('#massKgR') == '3', 'typing a mass moves its slider (%s)' % page.input_value('#massKgR'))

    # the circuit moves with the pump and stops with it
    flow = page.evaluate("document.getElementById('circuit').style.getPropertyValue('--flow-s')")
    check(flow.endswith('s') and 0.3 <= float(flow[:-1]) <= 4, 'flow animation period set from the pump flow (%s)' % flow)
    page.fill('#pumpFlowMlPerKgMin', '0'); page.wait_for_timeout(300)
    check('stopped' in page.get_attribute('#circuit', 'class'), 'pump stopped: circuit animation stopped')
    page.fill('#pumpFlowMlPerKgMin', '120'); page.wait_for_timeout(300)
    warmer = float(page.evaluate("document.getElementById('circuit').style.getPropertyValue('--warmer')"))
    check(0 < warmer <= 1, 'lamp intensity follows the warmer power (%.2f)' % warmer)
    page.evaluate("document.getElementById('s-heat').open = true"); page.wait_for_timeout(300)
    page.hover('#chartTemp', position={'x': 300, 'y': 100}); page.wait_for_timeout(100)
    texts = page.locator('#chartTemp .hover text').all_text_contents()
    check(len(texts) == 3 and any(t.startswith('patient') for t in texts), 'temperature chart reads values under the pointer (%s)' % texts)
    page.mouse.move(0, 0); page.wait_for_timeout(100)
    check(page.locator('#chartTemp .hover').count() == 0, 'readout disappears when the pointer leaves')

    # time to 36 C is a number at the defaults
    to36 = page.text_content('#rTo36').strip(); both = page.text_content('#rTo36Both').strip()
    check(to36.endswith('min') and both.endswith('min') and float(both.split()[0]) < float(to36.split()[0]), 'time to 36 C: bath off %s, bath and warmer off %s' % (to36, both))

    # a change during the run continues from the present moment and is marked on the chart
    page.click('#btnDefaults'); page.wait_for_timeout(1500)
    t_before = page.text_content('#lblT').strip()
    page.uncheck('#heOn'); page.wait_for_timeout(300)
    t_after = page.text_content('#lblT').strip()
    events = page.locator('#chartTemp .event').count()
    check(t_before != '0:00 h' and t_after >= t_before and events == 1, 'bath switched off at %s: run continues (now %s), one event line' % (t_before, t_after))
    page.click('#btnReset'); page.wait_for_timeout(50)
    check(page.locator('#chartTemp .event').count() == 0 and page.text_content('#lblT').strip() <= '0:01 h', 'reset clears the events and restarts at 0:00 (%s)' % page.text_content('#lblT').strip())
    page.check('#heOn'); page.click('#btnReset'); page.wait_for_timeout(50)

    # speed and scrubbing
    page.select_option('#speed', '1'); page.click('#btnReset'); page.wait_for_timeout(1200)
    check(page.text_content('#lblT').strip() == '0:00 h', 'at 1x the clock has not reached a minute after 1.2 s')
    page.select_option('#speed', '180')
    page.evaluate("document.getElementById('s-heat').open = true"); page.wait_for_timeout(200)
    page.locator('#chartTemp').scroll_into_view_if_needed(); box = page.locator('#chartTemp').bounding_box()
    page.mouse.move(box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.5); page.mouse.down(); page.mouse.move(box['x'] + box['width'] * 0.6, box['y'] + box['height'] * 0.5); page.mouse.up()
    page.wait_for_timeout(100)
    t_scrub = page.text_content('#lblT').strip()
    check(t_scrub >= '1:00 h', 'dragging on the temperature chart moves the clock (%s)' % t_scrub)
    page.click('#btnReset'); page.wait_for_timeout(100)

    # a hash that is not a valid selector must not break start-up
    page.goto(URL + '#1'); page.reload(); page.wait_for_timeout(500)
    check(page.text_content('#lblTp').strip() not in ('', '–') and not errors, 'page initialises with the hash #1 (Tp %s)' % page.text_content('#lblTp'))
    browser.close()

print('e2e: %d passed, %d failed' % (passed, failed))
sys.exit(1 if failed else 0)
