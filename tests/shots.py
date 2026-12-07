#!/usr/bin/env python3
"""Saves two screenshots of the built page for the README: the first screen and the heat section."""
import os
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
URL = 'file://' + os.path.join(HERE, '..', 'index.html')
OUT = os.path.join(HERE, '..', 'docs', 'screenshots')
os.makedirs(OUT, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', headless=True)
    page = b.new_page(viewport={'width': 1280, 'height': 840}, device_scale_factor=1)
    page.goto(URL); page.wait_for_timeout(1200)
    page.click('#btnPause')
    page.screenshot(path=os.path.join(OUT, 'first-screen.png'))
    page.click('#contents a[href="#s-heat"]'); page.wait_for_timeout(300)
    page.locator('#s-heat').screenshot(path=os.path.join(OUT, 'heat-section.png'))
    page.click('#contents a[href="#s-oxygen"]'); page.wait_for_timeout(300)
    page.locator('#s-oxygen').screenshot(path=os.path.join(OUT, 'oxygen-section.png'))
    b.close()
print('screenshots written to docs/screenshots/')
