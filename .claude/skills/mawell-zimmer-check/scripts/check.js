#!/usr/bin/env node
// Prüft im Buchungssystem des Mawell Resorts (Vioma) alle 2-Nächte-Aufenthalte
// für 2 Erwachsene in einem Zeitraum. Liest nur: wählt Daten und Zimmerkategorien,
// klickt nie auf "Weiter", gibt keine persönlichen Angaben ein, bucht nichts.
//
// Aufruf:  node check.js TT.MM.JJJJ TT.MM.JJJJ
// Ausgabe: JSON auf stdout. Fortschritt und Fehler auf stderr.

const { chromium } = require('playwright');

const URL = 'https://www.mawell-resort.de/de/service/online-buchen/vsc.php?step=roomtypes&c%5Bid_hotel%5D=3655';
const NIGHTS = 2;
const ADULTS = '2';

function log(...a) { console.error('[check]', ...a); }

function parseDate(s) {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec((s || '').trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  if (d.getUTCDate() !== +m[1] || d.getUTCMonth() !== +m[2] - 1) return null;
  return d;
}
const iso = d => d.toISOString().slice(0, 10);
const de = d => iso(d).split('-').reverse().join('.');
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
const euro = s => {
  const m = /([\d.]+),(\d{2})/.exec(s || '');
  return m ? Number(m[1].replace(/\./g, '') + '.' + m[2]) : null;
};

async function openPage(browser) {
  const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 1400, height: 1000 } });
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  const cookie = page.getByText('Nur essenzielle Cookies');
  if (await cookie.count()) await cookie.first().click({ timeout: 5000 }).catch(() => {});
  await page.locator('ibe-calendar button[data-day-name]').first().waitFor({ timeout: 30000 });
  return page;
}

// Scrollt im Kalender, bis der Tag im DOM vorhanden ist.
async function ensureDay(page, day) {
  const btn = page.locator(`ibe-calendar button[data-day-name="${day}"]`);
  for (let i = 0; i < 30 && !(await btn.count()); i++) {
    await page.evaluate(() => {
      const root = document.querySelector('ibe-calendar').shadowRoot;
      const sc = [...root.querySelectorAll('div')].find(e => /overflow-y-scroll/.test(e.className));
      if (sc) sc.scrollTop = sc.scrollHeight;
    });
    await page.waitForTimeout(1200);
  }
  return (await btn.count()) ? btn.first() : null;
}

async function calendarDays(page) {
  return page.evaluate(() => {
    const root = document.querySelector('ibe-calendar').shadowRoot;
    return [...root.querySelectorAll('button[data-day-name]')].map(b => {
      const pr = b.querySelector('.price-day-color');
      return { date: b.dataset.dayName, status: b.dataset.status, price: pr ? pr.textContent.replace(/[^\d]/g, '') : null };
    });
  });
}

async function readCategories(page) {
  return page.evaluate(() => [...document.querySelectorAll('label.vsc-menu-item-label')].map(l => ({
    id: l.getAttribute('for'),
    name: (l.querySelector('.name') || {}).textContent?.trim(),
    priceText: (l.querySelector('.mo_price') || {}).textContent?.trim() || null,
    bookable: /vsc-menu-item-state-bookable/.test(l.className),
  })));
}

async function readOffers(page) {
  return page.evaluate(() => [...document.querySelectorAll('.vsc-list-item')]
    .filter(li => li.querySelector('.vsc-list-item-name-title'))
    .map(li => {
      const t = sel => (li.querySelector(sel) || {}).textContent?.replace(/\s+/g, ' ').trim() || null;
      return {
        offer: t('.vsc-list-item-name-title'),
        cancellation: t('.vsc-cancelation-free'),
        catering: t('.vsc-list-pensions-info-item-pension .vsc-list-pensions-info-item-value'),
        priceText: t('.vsc-list-pensions-info-item-price .vsc-list-pensions-info-item-value'),
        perDayText: t('.vsc-list-pensions-dayprice'),
      };
    }));
}

async function readCancellationTerms(page) {
  return page.evaluate(() => {
    const txt = document.body.innerText;
    const i = txt.indexOf('Stornierungsbedingungen');
    if (i < 0) return null;
    return txt.slice(i + 'Stornierungsbedingungen'.length).split('\n').map(s => s.trim()).filter(Boolean)
      .filter(s => /^(Bis|Ab) /.test(s)).slice(0, 6);
  });
}

async function checkCombination(browser, arrival, departure) {
  const A = iso(arrival), D = iso(departure);
  const res = { arrival: de(arrival), departure: de(departure) };
  const page = await openPage(browser);
  try {
    const a = await ensureDay(page, A);
    if (!a) return { ...res, status: 'unbekannt', note: 'Anreisetag nicht im Kalender gefunden' };
    const aStatus = await a.getAttribute('data-status');
    if (aStatus !== 'bookable') return { ...res, status: 'nicht buchbar', calendarStatus: aStatus };
    await a.click();
    await page.waitForTimeout(1500);
    const d = await ensureDay(page, D);
    if (!d) return { ...res, status: 'nicht buchbar', note: 'Abreisetag nicht im Kalender' };
    const dStatus = await d.getAttribute('data-status');
    const dDisabled = await d.getAttribute('aria-disabled');
    if (dDisabled === 'true') return { ...res, status: 'nicht buchbar', note: `Abreisetag nicht wählbar (${dStatus})` };
    await d.click();
    // Zimmerauswahl lädt automatisch.
    try {
      await page.locator('label.vsc-menu-item-label').first().waitFor({ timeout: 20000 });
    } catch {
      return { ...res, status: 'nicht buchbar', note: `Zimmerauswahl nicht geladen (Abreisetag-Status ${dStatus})` };
    }
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1500);

    // Anzahl Erwachsene prüfen und notfalls auf 2 setzen.
    const sel = page.locator('.vsc-item-roomtypes-alloc select').first();
    if (await sel.count() && (await sel.inputValue()) !== ADULTS) {
      log(`${A}: setze Erwachsene auf ${ADULTS}`);
      await sel.selectOption(ADULTS);
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.waitForTimeout(2500);
    }
    const adults = await sel.count() ? await sel.inputValue() : null;

    const categories = (await readCategories(page)).filter(c => c.name).map(c => ({ ...c, price: euro(c.priceText) }));
    const bookable = categories.filter(c => c.bookable && c.price != null);
    if (!bookable.length) {
      return { ...res, status: 'nicht buchbar', adults, categories, note: 'keine buchbare Zimmerkategorie' };
    }
    const min = Math.min(...bookable.map(c => c.price));
    const cheapest = bookable.filter(c => c.price === min);

    const details = [];
    for (const cat of cheapest) {
      await page.locator(`label.vsc-menu-item-label[for="${cat.id}"]`).click();
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.waitForTimeout(2000);
      const offers = (await readOffers(page)).map(o => ({ ...o, price: euro(o.priceText) }));
      const cancellationTerms = await readCancellationTerms(page);
      details.push({ category: cat.name, price: cat.price, offers, cancellationTerms });
    }
    return {
      ...res,
      status: 'buchbar',
      adults,
      categories: categories.map(({ id, priceText, ...c }) => c),
      cheapest: details,
    };
  } finally {
    await page.close();
  }
}

(async () => {
  const [vonS, bisS] = process.argv.slice(2);
  const von = parseDate(vonS), bis = parseDate(bisS);
  if (!von || !bis) {
    console.error('Aufruf: node check.js TT.MM.JJJJ TT.MM.JJJJ');
    process.exit(2);
  }
  const today = new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()));
  if (von < today) { console.error('Das Von-Datum liegt in der Vergangenheit.'); process.exit(2); }
  if (addDays(von, NIGHTS) > bis) { console.error('Der Zeitraum ist kürzer als 2 Nächte.'); process.exit(2); }

  const browser = await chromium.launch();
  const out = { checkedAt: new Date().toISOString(), range: { from: de(von), to: de(bis) }, adults: 2, nights: NIGHTS, booked: false, results: [], nextBookableArrival: null };
  try {
    // Kalender einmal lesen: Status aller Tage bis kurz nach dem Zeitraum.
    const page = await openPage(browser);
    await ensureDay(page, iso(addDays(bis, 60)));
    const cal = await calendarDays(page);
    await page.close();
    const status = Object.fromEntries(cal.map(c => [c.date, c]));

    for (let a = von; addDays(a, NIGHTS) <= bis; a = addDays(a, 1)) {
      const d = addDays(a, NIGHTS);
      const c = status[iso(a)];
      if (a.getUTCDay() === 1) {
        out.results.push({ arrival: de(a), departure: de(d), status: 'Ruhetag' });
        continue;
      }
      if (c && c.status !== 'bookable') {
        out.results.push({ arrival: de(a), departure: de(d), status: 'nicht buchbar', calendarStatus: c.status });
        continue;
      }
      log(`prüfe ${de(a)} – ${de(d)}`);
      out.results.push(await checkCombination(browser, a, d));
    }

    if (!out.results.some(r => r.status === 'buchbar')) {
      const next = cal.find(c => c.date > iso(bis) && c.status === 'bookable');
      if (next) out.nextBookableArrival = { date: de(new Date(next.date + 'T00:00:00Z')), pricePerNightFrom: next.price ? Number(next.price) : null };
    }
  } finally {
    await browser.close();
  }
  console.log(JSON.stringify(out, null, 2));
})().catch(e => { console.error(e); process.exit(1); });
