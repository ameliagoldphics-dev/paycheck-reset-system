/*
 * Paycheck Reset System — version 1
 *
 * Plain JavaScript. No frameworks, no build step, no network calls.
 * All money is stored as a whole number of minor units (kobo, cents, pence)
 * to avoid rounding mistakes. For example, 12.50 is stored as 1250.
 */

(function () {
  'use strict';

  /* ======================================================================
     1. Constants
     ====================================================================== */

  const STORAGE_KEY = 'paycheck-reset-system-v1';
  const VERSION = 1;

  const COUNTRIES = {
    NG: {
      name: 'Nigeria',
      currency: 'NGN',
      locale: 'en-NG',
      defaultCycle: 'monthly',
      cycleHint: 'Most people in Nigeria get paid once a month. Pick what is true for you.'
    },
    US: {
      name: 'United States',
      currency: 'USD',
      locale: 'en-US',
      defaultCycle: 'biweekly',
      cycleHint: 'Many people in the USA get paid every two weeks. Pick what is true for you.'
    },
    GB: {
      name: 'United Kingdom',
      currency: 'GBP',
      locale: 'en-GB',
      defaultCycle: 'monthly',
      cycleHint: 'Most people in the UK get paid once a month. Pick what is true for you.'
    },
    CA: {
      name: 'Canada',
      currency: 'CAD',
      locale: 'en-US',
      defaultCycle: 'monthly',
      cycleHint: 'Most people in Canada get paid once a month. Pick what is true for you.'
    }
  };

  const SYMBOLS = { NGN: '₦', USD: '$', GBP: '£', CAD: 'CA$' };

  const CYCLE_LABELS = {
    monthly: 'Once a month',
    biweekly: 'Every two weeks'
  };

  const TABS = ['home', 'bills', 'spends', 'past', 'setup'];

  const NAV_ITEMS = [
    { tab: 'home', label: 'Home', icon: 'home' },
    { tab: 'bills', label: 'Bills', icon: 'bills' },
    { tab: 'spends', label: 'Spends', icon: 'wallet' },
    { tab: 'past', label: 'Past', icon: 'past' },
    { tab: 'setup', label: 'Setup', icon: 'setup' }
  ];

  const ICONS = {
    home: '<path d="M3 10.7 12 3.3l9 7.4"/><path d="M5.2 9.4V20.7h13.6V9.4"/><path d="M9.6 20.7v-6.2h4.8v6.2"/>',
    bills: '<path d="M6 3h12a1 1 0 0 1 1 1v17l-3-2-3 2-3-2-3 2V4a1 1 0 0 1 1-1Z"/><path d="M9 8h6M9 12h6"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18"/><circle cx="16.6" cy="14.5" r="1"/>',
    past: '<path d="M3.2 12a8.8 8.8 0 1 0 2.9-6.5L3.2 8"/><path d="M3.2 3.2V8h4.8"/><path d="M12 7.4v4.9l3.2 1.9"/>',
    setup: '<path d="M4 7h9.5M18.5 7H20M4 17h1.5M10.5 17H20"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2.2"/><path d="M5 15H4.2A1.2 1.2 0 0 1 3 13.8V4.2A1.2 1.2 0 0 1 4.2 3h9.6A1.2 1.2 0 0 1 15 4.2V5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6.2 7l1 13h9.6l1-13"/><path d="M10 11v5.2M14 11v5.2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    check: '<path d="m5 12.6 4.2 4.2L19 7.2"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    spark: '<path d="M12 3.2l1.7 4.7 4.7 1.7-4.7 1.7L12 16l-1.7-4.7-4.7-1.7 4.7-1.7L12 3.2Z"/><path d="M18.8 15.2l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/>'
  };

  /* ======================================================================
     2. Small helpers
     ====================================================================== */

  function icon(name) {
    return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICONS[name] || '') + '</svg>';
  }

  const ESCAPE_MAP = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };

  function esc(value) {
    return String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, function (char) {
      return ESCAPE_MAP[char];
    });
  }

  function cleanText(value, maxLength) {
    const text = String(value === null || value === undefined ? '' : value)
      .replace(/[\t\r\n]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return text.slice(0, maxLength);
  }

  function uid() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID();
      }
    } catch (error) {
      // Fall through to the simple ID below.
    }
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function pad2(number) {
    return String(number).padStart(2, '0');
  }

  function cloneData(value) {
    return JSON.parse(JSON.stringify(value));
  }

  /* ======================================================================
     3. Dates (all local time, stored as YYYY-MM-DD)
     ====================================================================== */

  function todayISO() {
    const now = new Date();
    return now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
  }

  function toISO(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function parseISO(iso) {
    const parts = String(iso).split('-').map(Number);
    // Noon avoids daylight saving jumps around midnight.
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
  }

  function isValidISO(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parts = value.split('-').map(Number);
    const date = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
    return date.getFullYear() === parts[0] && date.getMonth() === parts[1] - 1 && date.getDate() === parts[2];
  }

  function addDaysISO(iso, days) {
    const date = parseISO(iso);
    date.setDate(date.getDate() + days);
    return toISO(date);
  }

  function addMonthsISO(iso, months) {
    const parts = iso.split('-').map(Number);
    const day = parts[2];
    const targetIndex = (parts[1] - 1) + months;
    const targetYear = parts[0] + Math.floor(targetIndex / 12);
    const targetMonth = ((targetIndex % 12) + 12) % 12;
    const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
    return targetYear + '-' + pad2(targetMonth + 1) + '-' + pad2(Math.min(day, lastDay));
  }

  function daysBetween(fromISO, toISOValue) {
    const from = String(fromISO).split('-').map(Number);
    const to = String(toISOValue).split('-').map(Number);
    const fromUTC = Date.UTC(from[0], from[1] - 1, from[2]);
    const toUTC = Date.UTC(to[0], to[1] - 1, to[2]);
    return Math.round((toUTC - fromUTC) / 86400000);
  }

  function advancePayday(iso, cycle, times) {
    const count = times || 1;
    if (cycle === 'biweekly') return addDaysISO(iso, 14 * count);
    let result = iso;
    for (let i = 0; i < count; i += 1) {
      result = addMonthsISO(result, 1);
    }
    return result;
  }

  function formatMediumDateIn(iso, countryKey) {
    if (!isValidISO(iso)) return '';
    const country = COUNTRIES[countryKey] || COUNTRIES.NG;
    try {
      return new Intl.DateTimeFormat(country.locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(parseISO(iso));
    } catch (error) {
      return iso;
    }
  }

  function formatMediumDate(iso) {
    return formatMediumDateIn(iso, state.country || 'NG');
  }

  function formatSpendDateLabel(iso, today) {
    const difference = daysBetween(iso, today);
    if (difference === 0) return 'Today';
    if (difference === 1) return 'Yesterday';

    const country = COUNTRIES[state.country] || COUNTRIES.NG;
    const options = { weekday: 'short', day: 'numeric', month: 'short' };
    if (iso.slice(0, 4) !== today.slice(0, 4)) options.year = 'numeric';

    try {
      return new Intl.DateTimeFormat(country.locale, options).format(parseISO(iso));
    } catch (error) {
      return iso;
    }
  }

  /* ======================================================================
     4. Money helpers
     ====================================================================== */

  // Accepts "1500", "1,500", "1500.5", "₦1,500.50", "CA$25", and so on.
  // Returns a whole number of minor units, or null when the text is not an amount.
  function parseAmountToMinor(raw) {
    let text = String(raw === null || raw === undefined ? '' : raw).trim();
    text = text.replace(/^CA(?=\$)/i, '');
    text = text.replace(/[$₦£,\s]/g, '');

    if (!/^(?:\d+|\d*\.\d{1,2})$/.test(text)) return null;

    const pieces = text.split('.');
    const whole = Number(pieces[0] || '0');
    const fraction = Number(((pieces[1] || '') + '00').slice(0, 2));

    if (!Number.isSafeInteger(whole) || whole > 1000000000000) return null;

    const minor = whole * 100 + fraction;
    return Number.isSafeInteger(minor) ? minor : null;
  }

  function plainAmount(minor) {
    const value = Number(minor) || 0;
    const sign = value < 0 ? '-' : '';
    return sign + (Math.abs(value) / 100).toFixed(2);
  }

  function inputAmount(minor) {
    if (!Number.isFinite(minor) || minor === 0) return '';
    return minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2);
  }

  function formatMoney(minor, countryKey) {
    const country = COUNTRIES[countryKey || state.country] || COUNTRIES.NG;
    const value = Number(minor) || 0;
    const abs = Math.abs(value) / 100;
    let numberText;

    try {
      numberText = new Intl.NumberFormat(country.locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(abs);
    } catch (error) {
      numberText = abs.toFixed(2);
    }

    return (value < 0 ? '-' : '') + SYMBOLS[country.currency] + numberText;
  }

  function divideRound(minor, days) {
    if (minor >= 0) return Math.round(minor / days);
    return -Math.round(-minor / days);
  }

  function sumMinor(items) {
    return items.reduce(function (total, item) {
      return total + (Number.isInteger(item.amountMinor) ? item.amountMinor : 0);
    }, 0);
  }

  /* ======================================================================
     5. State and storage
     ====================================================================== */

  function emptyState() {
    return {
      version: VERSION,
      configured: false,
      country: null,
      cycle: null,
      startDate: null,
      nextPayday: null,
      takeHomeMinor: 0,
      savingsMinor: 0,
      dailyAmountMinor: 0,
      dailyDays: 0,
      bills: [],
      spends: [],
      periods: []
    };
  }

  function sanitizeBill(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.id !== 'string' || typeof raw.name !== 'string' || !raw.name.trim()) return null;
    if (!Number.isInteger(raw.amountMinor) || raw.amountMinor <= 0) return null;

    if (raw.dueType === 'day') {
      if (!Number.isInteger(raw.dueDay) || raw.dueDay < 1 || raw.dueDay > 31) return null;
      return {
        id: raw.id,
        name: cleanText(raw.name, 50),
        amountMinor: raw.amountMinor,
        dueType: 'day',
        dueDay: raw.dueDay,
        dueDate: null,
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : ''
      };
    }

    if (raw.dueType === 'date' && isValidISO(raw.dueDate)) {
      return {
        id: raw.id,
        name: cleanText(raw.name, 50),
        amountMinor: raw.amountMinor,
        dueType: 'date',
        dueDay: null,
        dueDate: raw.dueDate,
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : ''
      };
    }

    return null;
  }

  function sanitizeSpend(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.id !== 'string' || !Number.isInteger(raw.amountMinor) || raw.amountMinor <= 0) return null;
    if (!isValidISO(raw.date)) return null;
    return {
      id: raw.id,
      amountMinor: raw.amountMinor,
      note: cleanText(raw.note || '', 80),
      date: raw.date,
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : ''
    };
  }

  function sanitizePeriod(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (!COUNTRIES[raw.country] || !CYCLE_LABELS[raw.cycle]) return null;
    if (!isValidISO(raw.startDate) || !isValidISO(raw.nextPayday)) return null;
    const asInt = function (value) { return Number.isInteger(value) ? value : 0; };
    const bills = Array.isArray(raw.bills) ? raw.bills : [];
    const spends = Array.isArray(raw.spends) ? raw.spends : [];

    return {
      id: typeof raw.id === 'string' ? raw.id : uid(),
      country: raw.country,
      cycle: raw.cycle,
      startDate: raw.startDate,
      nextPayday: raw.nextPayday,
      closedAt: typeof raw.closedAt === 'string' ? raw.closedAt : '',
      closedEarly: Boolean(raw.closedEarly),
      takeHomeMinor: asInt(raw.takeHomeMinor),
      savingsMinor: asInt(raw.savingsMinor),
      dailyAmountMinor: asInt(raw.dailyAmountMinor),
      dailyDays: asInt(raw.dailyDays),
      billsTotalMinor: asInt(raw.billsTotalMinor),
      spentMinor: asInt(raw.spentMinor),
      spendCount: Number.isInteger(raw.spendCount) ? raw.spendCount : spends.length,
      bills: bills,
      spends: spends
    };
  }

  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object' || raw.version !== VERSION || !raw.configured) {
      return emptyState();
    }
    if (!COUNTRIES[raw.country] || !CYCLE_LABELS[raw.cycle]) return emptyState();
    if (!isValidISO(raw.nextPayday) || !Number.isInteger(raw.takeHomeMinor) || raw.takeHomeMinor <= 0) {
      return emptyState();
    }

    const fresh = emptyState();
    fresh.configured = true;
    fresh.country = raw.country;
    fresh.cycle = raw.cycle;
    fresh.startDate = isValidISO(raw.startDate) ? raw.startDate : todayISO();
    fresh.nextPayday = raw.nextPayday;
    fresh.takeHomeMinor = raw.takeHomeMinor;
    fresh.savingsMinor = Number.isInteger(raw.savingsMinor) && raw.savingsMinor >= 0 ? raw.savingsMinor : 0;
    fresh.dailyAmountMinor = Number.isInteger(raw.dailyAmountMinor) ? raw.dailyAmountMinor : 0;
    fresh.dailyDays = Number.isInteger(raw.dailyDays) && raw.dailyDays > 0 ? raw.dailyDays : 0;
    fresh.bills = (Array.isArray(raw.bills) ? raw.bills : []).map(sanitizeBill).filter(Boolean);
    fresh.spends = (Array.isArray(raw.spends) ? raw.spends : []).map(sanitizeSpend).filter(Boolean);
    fresh.periods = (Array.isArray(raw.periods) ? raw.periods : []).map(sanitizePeriod).filter(Boolean);

    if (fresh.dailyDays === 0) {
      const days = daysBetween(todayISO(), fresh.nextPayday);
      fresh.dailyDays = Math.max(days, 0);
      fresh.dailyAmountMinor = days > 0
        ? divideRound(fresh.takeHomeMinor - sumMinor(fresh.bills) - fresh.savingsMinor, days)
        : 0;
    }

    return fresh;
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyState();
      return sanitizeState(JSON.parse(raw));
    } catch (error) {
      return emptyState();
    }
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageOK = true;
    } catch (error) {
      storageOK = false;
    }
  }

  /* ======================================================================
     6. Runtime variables
     ====================================================================== */

  let state = emptyState();
  let els = null;
  let ui = { billForm: null, lastTab: null };
  let pendingConfirm = null;
  let toastTimer = null;
  let todayAtRender = todayISO();
  let storageOK = true;

  try {
    const testKey = '__paycheck_reset_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
  } catch (error) {
    storageOK = false;
  }

  /* ======================================================================
     7. Plan calculations
     ====================================================================== */

  function getPoolMinor() {
    return state.takeHomeMinor - sumMinor(state.bills) - state.savingsMinor;
  }

  function getSpentTodayMinor(today) {
    return state.spends.reduce(function (total, spend) {
      return spend.date === today ? total + spend.amountMinor : total;
    }, 0);
  }

  function recalcDaily(today) {
    const days = daysBetween(today, state.nextPayday);
    state.dailyDays = Math.max(days, 0);
    state.dailyAmountMinor = days > 0 ? divideRound(getPoolMinor(), days) : 0;
  }

  function billDueLabel(bill) {
    if (bill.dueType === 'date') return 'Due ' + formatMediumDate(bill.dueDate);
    return 'Day ' + bill.dueDay + ' of each month';
  }

  function billDuePlain(bill) {
    if (bill.dueType === 'date') return bill.dueDate;
    return 'Day ' + bill.dueDay + ' of each month';
  }

  function buildPlanText(today) {
    const country = COUNTRIES[state.country];
    const code = country.currency;
    const lines = [
      'Paycheck Reset System - Plan',
      'Country\t' + country.name,
      'Currency\t' + code,
      'Pay cycle\t' + CYCLE_LABELS[state.cycle],
      'Next payday\t' + state.nextPayday,
      'Days until payday\t' + daysBetween(today, state.nextPayday),
      'Take-home pay (' + code + ')\t' + plainAmount(state.takeHomeMinor),
      'Bills total (' + code + ')\t' + plainAmount(sumMinor(state.bills)),
      'Savings set aside (' + code + ')\t' + plainAmount(state.savingsMinor),
      'Safe to spend per day (' + code + ')\t' + plainAmount(state.dailyAmountMinor),
      '',
      'Bills\tAmount (' + code + ')\tDue'
    ];

    if (state.bills.length === 0) {
      lines.push('No bills\t0.00\t-');
    } else {
      state.bills.forEach(function (bill) {
        lines.push(cleanText(bill.name, 50) + '\t' + plainAmount(bill.amountMinor) + '\t' + billDuePlain(bill));
      });
    }

    return lines.join('\n');
  }

  /* ======================================================================
     8. Setup
     ====================================================================== */

  function detectCountry() {
    try {
      const language = String(navigator.language || '').toUpperCase();
      if (language.endsWith('-NG')) return 'NG';
      if (language.endsWith('-US')) return 'US';
      if (language.endsWith('-GB')) return 'GB';
      if (language.endsWith('-CA')) return 'CA';
    } catch (error) {
      // Use the fallback below.
    }
    return 'NG';
  }

  function setupFormHTML(values, isOnboarding) {
    const country = COUNTRIES[values.country];
    const symbol = SYMBOLS[country.currency];
    const minPayday = addDaysISO(todayISO(), 1);

    const countryOptions = Object.keys(COUNTRIES).map(function (key) {
      const item = COUNTRIES[key];
      return '<option value="' + key + '"' + (key === values.country ? ' selected' : '') + '>' +
        esc(item.name) + ' — ' + item.currency + ' (' + SYMBOLS[item.currency] + ')</option>';
    }).join('');

    return '' +
      '<form id="setup-form" class="card form-card setup-form" novalidate>' +
        (isOnboarding
          ? '<div class="form-intro">' +
              '<span class="step-tag">Set up in one minute</span>' +
              '<h2>Start your plan</h2>' +
              '<p>Four quick things. You can change them later.</p>' +
            '</div>'
          : '') +
        '<div class="field">' +
          '<label for="setup-country">Country and currency</label>' +
          '<div class="select-wrap">' +
            '<select id="setup-country" name="country" aria-describedby="setup-country-help">' + countryOptions + '</select>' +
          '</div>' +
          '<p class="help" id="setup-country-help">This sets the money symbol for your plan.</p>' +
          '<p class="error" data-error-for="country" role="alert" hidden></p>' +
        '</div>' +

        '<fieldset class="field">' +
          '<legend>Pay cycle</legend>' +
          '<div class="segmented two" aria-label="Pay cycle">' +
            '<label class="segment">' +
              '<input type="radio" name="cycle" value="monthly"' + (values.cycle === 'monthly' ? ' checked' : '') + '>' +
              '<span>Once a month</span>' +
            '</label>' +
            '<label class="segment">' +
              '<input type="radio" name="cycle" value="biweekly"' + (values.cycle === 'biweekly' ? ' checked' : '') + '>' +
              '<span>Every two weeks</span>' +
            '</label>' +
          '</div>' +
          '<p class="help" id="cycle-hint">' + esc(country.cycleHint) + '</p>' +
          '<p class="error" data-error-for="cycle" role="alert" hidden></p>' +
        '</fieldset>' +

        '<div class="field">' +
          '<label for="setup-payday">Next payday</label>' +
          '<input id="setup-payday" name="payday" type="date" min="' + minPayday + '" value="' + esc(values.payday) + '" aria-describedby="setup-payday-help">' +
          '<p class="help" id="setup-payday-help">Pick a date after today. This is the day your next pay lands.</p>' +
          '<p class="error" data-error-for="payday" role="alert" hidden></p>' +
        '</div>' +

        '<div class="field">' +
          '<label for="setup-pay">Take-home pay for this pay period</label>' +
          '<div class="money-input">' +
            '<span class="money-symbol" data-currency-symbol aria-hidden="true">' + symbol + '</span>' +
            '<input id="setup-pay" name="takeHome" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" maxlength="18" value="' + esc(values.takeHome) + '" aria-describedby="setup-pay-help">' +
          '</div>' +
          '<p class="help" id="setup-pay-help">Type the amount that actually reaches your account. No tax math needed.</p>' +
          '<p class="error" data-error-for="takeHome" role="alert" hidden></p>' +
        '</div>' +

        '<div class="field">' +
          '<label for="setup-savings">Savings to keep aside <span class="optional">(optional)</span></label>' +
          '<div class="money-input">' +
            '<span class="money-symbol" data-currency-symbol aria-hidden="true">' + symbol + '</span>' +
            '<input id="setup-savings" name="savings" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" maxlength="18" value="' + esc(values.savings) + '" aria-describedby="setup-savings-help">' +
          '</div>' +
          '<p class="help" id="setup-savings-help">Money you do not want to spend. Leave it empty or type 0 if none.</p>' +
          '<p class="error" data-error-for="savings" role="alert" hidden></p>' +
        '</div>' +

        '<button type="submit" class="btn btn-primary btn-block btn-lg">' + (isOnboarding ? 'See my safe amount' : 'Save changes') + '</button>' +
        (isOnboarding ? '' : '<button type="button" class="btn btn-ghost btn-block" data-action="cancel-setup">Cancel</button>') +
      '</form>';
  }

  function onboardingHTML(values) {
    return '' +
      '<section class="welcome" aria-labelledby="welcome-title">' +
        '<span class="welcome-badge">' + icon('spark') + 'Simple money plan</span>' +
        '<h1 id="welcome-title">Know what you can spend today.</h1>' +
        '<p class="welcome-text">No tax math. No bank linking. Just the pay that lands in your account, your bills, and your plan.</p>' +
        '<ul class="welcome-points">' +
          '<li>' + icon('check') + '<span>One clear safe-to-spend amount</span></li>' +
          '<li>' + icon('check') + '<span>Log spends in a second</span></li>' +
          '<li>' + icon('check') + '<span>Works offline. Your data stays on this device.</span></li>' +
        '</ul>' +
      '</section>' +
      setupFormHTML(values, true);
  }

  function handleCountryChange(select) {
    const country = COUNTRIES[select.value];
    const form = select.form;
    if (!country || !form) return;

    // Pick this country's usual pay cycle. The user can still change it.
    const defaultRadio = form.querySelector('input[name="cycle"][value="' + country.defaultCycle + '"]');
    if (defaultRadio) defaultRadio.checked = true;

    form.querySelectorAll('[data-currency-symbol]').forEach(function (symbol) {
      symbol.textContent = SYMBOLS[country.currency];
    });

    const hint = document.getElementById('cycle-hint');
    if (hint) hint.textContent = country.cycleHint;

    clearFieldError(form, 'country');
    clearFieldError(form, 'cycle');
  }

  function handleSetupSubmit(form) {
    clearFormErrors(form);

    const data = new FormData(form);
    const countryKey = String(data.get('country') || '');
    const cycle = String(data.get('cycle') || '');
    const payday = String(data.get('payday') || '');
    const takeHomeRaw = String(data.get('takeHome') || '');
    const savingsRaw = String(data.get('savings') || '');
    const today = todayISO();

    let firstInvalid = null;
    const flag = function (name, message) {
      setFieldError(form, name, message);
      if (!firstInvalid) firstInvalid = form.querySelector('[name="' + name + '"]');
    };

    if (!COUNTRIES[countryKey]) flag('country', 'Pick your country.');
    if (!CYCLE_LABELS[cycle]) flag('cycle', 'Pick your pay cycle.');

    if (!payday) {
      flag('payday', 'Pick your next payday.');
    } else if (!isValidISO(payday)) {
      flag('payday', 'Pick a valid date for your next payday.');
    } else if (payday <= today) {
      flag('payday', 'Pick a payday after today.');
    }

    const takeHome = parseAmountToMinor(takeHomeRaw);
    if (takeHome === null) {
      flag('takeHome', takeHomeRaw.trim() === ''
        ? 'Enter your take-home pay.'
        : 'Enter an amount like 1500 or 1500.50.');
    } else if (takeHome <= 0) {
      flag('takeHome', 'Take-home pay must be more than zero.');
    }

    let savings = 0;
    if (savingsRaw.trim() !== '') {
      const parsedSavings = parseAmountToMinor(savingsRaw);
      if (parsedSavings === null) {
        flag('savings', 'Enter savings like 100 or 100.50, or leave it empty.');
      } else if (takeHome !== null && takeHome > 0 && parsedSavings > takeHome) {
        flag('savings', 'Savings cannot be more than your take-home pay.');
      } else {
        savings = parsedSavings;
      }
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const wasConfigured = state.configured;

    state.country = countryKey;
    state.cycle = cycle;
    state.nextPayday = payday;
    state.takeHomeMinor = takeHome;
    state.savingsMinor = savings;
    if (!wasConfigured || !isValidISO(state.startDate)) state.startDate = today;
    state.configured = true;

    recalcDaily(today);
    ui.billForm = null;
    saveState();

    showToast(wasConfigured
      ? 'Plan saved. Your numbers are up to date.'
      : 'Your plan is ready. Here is your safe amount.');

    go('home');
  }

  /* ======================================================================
     9. Home screen
     ====================================================================== */

  function spendRowHTML(spend) {
    const note = spend.note || '';
    return '' +
      '<li class="spend-row">' +
        '<span class="spend-name">' + esc(note || 'Spend') + '</span>' +
        '<span class="spend-right">' +
          '<strong class="spend-amount">' + formatMoney(spend.amountMinor) + '</strong>' +
          '<button type="button" class="icon-btn danger" data-action="delete-spend" data-id="' + esc(spend.id) + '" aria-label="Delete spend' + (note ? ': ' + esc(note) : '') + '">' + icon('trash') + '</button>' +
        '</span>' +
      '</li>';
  }

  function renderHome() {
    const today = todayISO();
    const days = daysBetween(today, state.nextPayday);
    const arrived = days <= 0;
    const billsTotal = sumMinor(state.bills);
    const pool = getPoolMinor();
    const daily = state.dailyAmountMinor;
    const spentToday = getSpentTodayMinor(today);
    const remaining = daily - spentToday;
    const periodText = formatMediumDate(state.startDate) + ' – ' + formatMediumDate(state.nextPayday);

    const head = '' +
      '<header class="page-head">' +
        '<p class="eyebrow">This pay period</p>' +
        '<h1>Your plan</h1>' +
        '<p class="page-sub">' + esc(periodText) + '</p>' +
      '</header>';

    if (arrived) {
      const lateDays = Math.abs(days);
      const paydayTitle = days === 0 ? 'Payday is here!' : 'Payday has passed';
      const paydayText = days === 0
        ? 'Your pay has landed. Start a new period to get your next safe-to-spend amount.'
        : 'Your payday was ' + lateDays + (lateDays === 1 ? ' day' : ' days') + ' ago. Start a new period to see your new safe-to-spend amount.';

      return head +
        '<section class="hero hero-payday" aria-labelledby="hero-title">' +
          '<div class="hero-icon">' + icon('calendar') + '</div>' +
          '<p class="hero-label">Payday</p>' +
          '<h2 id="hero-title">' + paydayTitle + '</h2>' +
          '<p class="hero-text">' + paydayText + '</p>' +
          '<button type="button" class="btn btn-accent btn-lg btn-block" data-action="ask-reset">Start new pay period</button>' +
        '</section>' +
        '<section class="card payday-next" aria-labelledby="next-title">' +
          '<h2 id="next-title">What happens next</h2>' +
          '<ul class="check-list">' +
            '<li>' + icon('check') + '<span>This period is saved in <strong>Past periods</strong>.</span></li>' +
            '<li>' + icon('check') + '<span>Your bills carry over. One-time bills with a passed date leave the list.</span></li>' +
            '<li>' + icon('check') + '<span>Your take-home pay and savings stay the same. Change them in <a class="inline-link" href="#setup">Setup</a> if they changed.</span></li>' +
          '</ul>' +
        '</section>';
    }

    const daysText = days === 1 ? '1 day until payday' : days + ' days until payday';
    const dailyIsNegative = daily < 0;
    const heroSub = dailyIsNegative
      ? 'This is short by ' + formatMoney(Math.abs(daily)) + ' for each day.'
      : 'Use the same daily amount until payday.';

    const hero = '' +
      '<section class="hero" aria-label="Your safe to spend amount">' +
        '<div class="hero-top">' +
          '<p class="hero-label">Safe to spend per day</p>' +
          '<span class="hero-chip">' + icon('calendar') + daysText + '</span>' +
        '</div>' +
        '<p class="hero-amount' + (dailyIsNegative ? ' is-negative' : '') + '">' + formatMoney(daily) + '</p>' +
        '<p class="hero-sub">' + heroSub + '</p>' +
        '<div class="hero-meta">' +
          '<span>Take-home ' + formatMoney(state.takeHomeMinor) + '</span>' +
          '<span class="dot" aria-hidden="true">•</span>' +
          '<span>' + esc(CYCLE_LABELS[state.cycle]) + '</span>' +
        '</div>' +
      '</section>';

    let shortNotice = '';
    if (pool < 0) {
      shortNotice = '' +
        '<div class="notice notice-warn" role="note">' +
          '<span class="notice-icon" aria-hidden="true">!</span>' +
          '<p><strong>Your plan is short by ' + formatMoney(Math.abs(pool)) + '.</strong> Bills and savings are more than your take-home pay. Lower a bill or savings to free up money.</p>' +
        '</div>';
    } else if (pool > 0 && daily === 0) {
      shortNotice = '' +
        '<div class="notice notice-warn" role="note">' +
          '<span class="notice-icon" aria-hidden="true">!</span>' +
          '<p>There is not enough left to make a daily amount. Check your bills and savings.</p>' +
        '</div>';
    }

    let todayAmountClass = '';
    let barClass = '';
    let barWidth = 0;
    let todayCaption = '';

    if (remaining < 0) {
      todayAmountClass = ' is-negative';
      barClass = ' is-over';
      barWidth = 100;
      if (daily <= 0) {
        todayCaption = spentToday > 0
          ? 'You have spent ' + formatMoney(spentToday) + ' today, and your plan is already short. Fix your plan to free up money.'
          : 'Your bills and savings are more than your pay right now. Fix your plan to free up money.';
      } else {
        todayCaption = 'You are ' + formatMoney(Math.abs(remaining)) + ' over today’s amount. No stress. Start fresh tomorrow.';
      }
    } else if (spentToday > 0) {
      barWidth = daily > 0 ? Math.min(100, (spentToday / daily) * 100) : 0;
      todayCaption = 'You have spent ' + formatMoney(spentToday) + ' of your ' + formatMoney(daily) + ' daily amount today.';
    } else if (daily > 0) {
      todayCaption = 'You have not logged a spend today. Your daily amount is ' + formatMoney(daily) + '.';
    } else {
      todayCaption = 'There is nothing left after bills and savings for this period.';
    }

    const todayCard = '' +
      '<section class="card today-card" aria-labelledby="today-title">' +
        '<p class="eyebrow" id="today-title">Safe to spend today</p>' +
        '<p class="today-amount' + todayAmountClass + '">' + formatMoney(remaining) + '</p>' +
        '<div class="progress' + barClass + '" aria-hidden="true"><span style="width:' + barWidth.toFixed(2) + '%"></span></div>' +
        '<p class="today-caption">' + todayCaption + '</p>' +
      '</section>';

    const logForm = '' +
      '<form id="spend-form" class="card form-card spend-form" novalidate>' +
        '<div class="form-heading">' +
          '<h2>Log a spend</h2>' +
          '<span>It takes a second.</span>' +
        '</div>' +
        '<div class="field">' +
          '<label for="spend-amount">Amount</label>' +
          '<div class="money-input">' +
            '<span class="money-symbol" aria-hidden="true">' + SYMBOLS[COUNTRIES[state.country].currency] + '</span>' +
            '<input id="spend-amount" name="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" maxlength="18" aria-describedby="spend-amount-error">' +
          '</div>' +
          '<p class="error" id="spend-amount-error" data-error-for="amount" role="alert" hidden></p>' +
        '</div>' +
        '<div class="field">' +
          '<label for="spend-note">Note <span class="optional">(optional)</span></label>' +
          '<input id="spend-note" name="note" type="text" maxlength="80" placeholder="e.g. Lunch" autocomplete="off">' +
        '</div>' +
        '<button type="submit" class="btn btn-primary btn-block btn-lg">Log spend</button>' +
      '</form>';

    const todaysSpends = state.spends.filter(function (spend) {
      return spend.date === today;
    }).reverse();

    const todaysHTML = todaysSpends.length === 0 ? '' : '' +
      '<section class="card list-card" aria-labelledby="today-spends-title">' +
        '<div class="section-head">' +
          '<h2 id="today-spends-title">Logged today</h2>' +
          '<span class="count-label">' + todaysSpends.length + (todaysSpends.length === 1 ? ' spend' : ' spends') + '</span>' +
        '</div>' +
        '<ul class="spend-list">' + todaysSpends.map(spendRowHTML).join('') + '</ul>' +
        '<a class="text-link" href="#spends">See all spends ' + icon('arrowRight') + '</a>' +
      '</section>';

    const planNote = pool < 0
      ? 'Your bills and savings are more than your pay right now. Lower a bill or savings to free up money. Until then, the plan shows ‘short’ for each day.'
      : 'We share this amount over the days in your pay period. That gives <strong>' + formatMoney(daily) + '</strong> each day. It stays the same until you change your plan or start a new period.';

    const planCard = '' +
      '<section class="card plan-card" aria-labelledby="plan-breakdown-title">' +
        '<p class="eyebrow">Your numbers</p>' +
        '<h2 id="plan-breakdown-title">How we got your daily amount</h2>' +
        '<dl class="breakdown">' +
          '<div class="breakdown-row"><dt>Take-home pay</dt><dd>' + formatMoney(state.takeHomeMinor) + '</dd></div>' +
          '<div class="breakdown-row"><dt>Bills</dt><dd>' + (billsTotal > 0 ? '-' : '') + formatMoney(billsTotal) + '</dd></div>' +
          '<div class="breakdown-row"><dt>Savings set aside</dt><dd>' + (state.savingsMinor > 0 ? '-' : '') + formatMoney(state.savingsMinor) + '</dd></div>' +
        '</dl>' +
        '<div class="breakdown-total">' +
          '<div><span>' + (pool < 0 ? 'Short for this period' : 'Left after bills and savings') + '</span>' +
            '<strong' + (pool < 0 ? ' class="is-negative"' : '') + '>' + formatMoney(pool) + '</strong></div>' +
        '</div>' +
        '<p class="plan-note">' + planNote + '</p>' +
        '<div class="plan-actions">' +
          '<button type="button" class="btn btn-primary btn-block" data-action="copy-plan">' + icon('copy') + 'Copy plan</button>' +
          '<a class="btn btn-secondary btn-block" href="#setup">' + icon('setup') + 'Edit setup</a>' +
        '</div>' +
      '</section>';

    const paydayCard = '' +
      '<section class="card payday-card" aria-labelledby="payday-title">' +
        '<div class="payday-head">' +
          '<div class="payday-icon">' + icon('calendar') + '</div>' +
          '<div>' +
            '<h2 id="payday-title">When payday comes</h2>' +
            '<p>Start a new period on payday. We save this one in Past periods and work out your new daily amount.</p>' +
          '</div>' +
        '</div>' +
        '<button type="button" class="btn btn-secondary btn-block" data-action="ask-reset">Start a new period</button>' +
      '</section>';

    return head + hero + shortNotice + todayCard + logForm + todaysHTML + planCard + paydayCard;
  }

  function handleSpendSubmit(form) {
    clearFormErrors(form);

    if (daysBetween(todayISO(), state.nextPayday) <= 0) {
      render();
      return;
    }

    const amountInput = form.elements.amount;
    const noteInput = form.elements.note;
    const amountRaw = amountInput.value;
    const amount = parseAmountToMinor(amountRaw);

    if (amount === null) {
      setFieldError(form, 'amount', amountRaw.trim() === ''
        ? 'Enter the amount you spent.'
        : 'Enter an amount like 12 or 12.50.');
      amountInput.focus();
      return;
    }
    if (amount <= 0) {
      setFieldError(form, 'amount', 'The amount must be more than zero.');
      amountInput.focus();
      return;
    }

    state.spends.push({
      id: uid(),
      amountMinor: amount,
      note: cleanText(noteInput.value, 80),
      date: todayISO(),
      createdAt: new Date().toISOString()
    });

    saveState();
    render();
    showToast('Spend logged.');
  }

  function askDeleteSpend(id) {
    const spend = state.spends.find(function (item) { return item.id === id; });
    if (!spend) return;

    const today = todayISO();
    const isToday = spend.date === today;
    const activePeriod = daysBetween(today, state.nextPayday) > 0;
    const notePart = spend.note ? ' for “' + esc(spend.note) + '”' : '';

    openConfirm({
      title: 'Delete this spend?',
      bodyHTML: '<p><strong>' + formatMoney(spend.amountMinor) + '</strong>' + notePart + ' will be removed from your history.</p>' +
        (isToday && activePeriod ? '<p>Your safe-to-spend-today amount will go back up.</p>' : ''),
      confirmLabel: 'Delete spend',
      cancelLabel: 'Keep it',
      tone: 'danger',
      onConfirm: function () {
        state.spends = state.spends.filter(function (item) { return item.id !== id; });
        saveState();
        render();
        showToast('Spend deleted.');
      }
    });
  }

  /* ======================================================================
     10. Bills screen
     ====================================================================== */

  function dayOptions(selected) {
    let html = '<option value="">Pick a day</option>';
    for (let day = 1; day <= 31; day += 1) {
      html += '<option value="' + day + '"' + (Number(selected) === day ? ' selected' : '') + '>' + day + '</option>';
    }
    return html;
  }

  function renderBillForm(bill) {
    const isEdit = Boolean(bill);
    const dueType = bill && bill.dueType === 'date' ? 'date' : 'day';
    const dueDay = bill && bill.dueType === 'day' ? bill.dueDay : '';
    const dueDate = bill && bill.dueType === 'date' ? bill.dueDate : '';
    const symbol = SYMBOLS[COUNTRIES[state.country].currency];

    return '' +
      '<form id="bill-form" class="card form-card bill-form" novalidate>' +
        '<div class="form-title-row">' +
          '<div>' +
            '<p class="eyebrow">' + (isEdit ? 'Edit bill' : 'New bill') + '</p>' +
            '<h2>' + (isEdit ? 'Edit this bill' : 'Add a bill') + '</h2>' +
          '</div>' +
          '<button type="button" class="icon-btn" data-action="cancel-bill" aria-label="Close bill form">' + icon('close') + '</button>' +
        '</div>' +

        '<div class="field">' +
          '<label for="bill-name">Bill name</label>' +
          '<input id="bill-name" name="name" type="text" maxlength="50" autocomplete="off" placeholder="e.g. Rent" value="' + esc(bill ? bill.name : '') + '">' +
          '<p class="error" data-error-for="name" role="alert" hidden></p>' +
        '</div>' +

        '<div class="field">' +
          '<label for="bill-amount">Amount</label>' +
          '<div class="money-input">' +
            '<span class="money-symbol" aria-hidden="true">' + symbol + '</span>' +
            '<input id="bill-amount" name="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" maxlength="18" value="' + (bill ? esc(inputAmount(bill.amountMinor)) : '') + '">' +
          '</div>' +
          '<p class="error" data-error-for="amount" role="alert" hidden></p>' +
        '</div>' +

        '<fieldset class="field">' +
          '<legend>Due date</legend>' +
          '<div class="segmented two" aria-label="How this bill is due">' +
            '<label class="segment">' +
              '<input type="radio" name="dueType" value="day"' + (dueType === 'day' ? ' checked' : '') + '>' +
              '<span>Day of month</span>' +
            '</label>' +
            '<label class="segment">' +
              '<input type="radio" name="dueType" value="date"' + (dueType === 'date' ? ' checked' : '') + '>' +
              '<span>Exact date</span>' +
            '</label>' +
          '</div>' +

          '<div class="due-fields">' +
            '<div class="field nested" data-due-field="day"' + (dueType === 'day' ? '' : ' hidden') + '>' +
              '<label for="bill-due-day">Day of the month</label>' +
              '<div class="select-wrap">' +
                '<select id="bill-due-day" name="dueDay">' + dayOptions(dueDay) + '</select>' +
              '</div>' +
              '<p class="help">Use a day from 1 to 31. This kind of bill stays in your list when you start a new period.</p>' +
              '<p class="error" data-error-for="dueDay" role="alert" hidden></p>' +
            '</div>' +

            '<div class="field nested" data-due-field="date"' + (dueType === 'date' ? '' : ' hidden') + '>' +
              '<label for="bill-due-date">Exact date</label>' +
              '<input id="bill-due-date" name="dueDate" type="date" value="' + esc(dueDate) + '">' +
              '<p class="help">Use this for a one-time bill. It leaves your list after its date has passed when you start a new period.</p>' +
              '<p class="error" data-error-for="dueDate" role="alert" hidden></p>' +
            '</div>' +
          '</div>' +
        '</fieldset>' +

        '<div class="form-actions">' +
          '<button type="submit" class="btn btn-primary btn-block">' + (isEdit ? 'Save bill' : 'Add bill') + '</button>' +
          '<button type="button" class="btn btn-secondary btn-block" data-action="cancel-bill">Cancel</button>' +
        '</div>' +
      '</form>';
  }

  function renderBills() {
    const bills = state.bills;
    const total = sumMinor(bills);
    const formOpen = Boolean(ui.billForm);

    let editingBill = null;
    if (formOpen && ui.billForm.mode === 'edit') {
      editingBill = bills.find(function (bill) { return bill.id === ui.billForm.id; }) || null;
      if (!editingBill) ui.billForm = { mode: 'add', id: null };
    }

    const head = '' +
      '<header class="page-head">' +
        '<p class="eyebrow">Fixed bills</p>' +
        '<h1>Bills</h1>' +
        '<p class="page-sub">Add the bills you pay in this pay period. They come off your pay before your daily amount.</p>' +
      '</header>';

    const summary = bills.length === 0 ? '' : '' +
      '<section class="card summary-card" aria-label="Bills summary">' +
        '<p class="eyebrow">Bills this period</p>' +
        '<p class="summary-amount">' + formatMoney(total) + '</p>' +
        '<p class="summary-note">We take these bills off your pay before we work out your safe-to-spend amount.</p>' +
      '</section>';

    const formHTML = formOpen ? renderBillForm(editingBill) : '';

    const addButton = (!formOpen && bills.length > 0)
      ? '<button type="button" class="btn btn-primary btn-block" data-action="add-bill">' + icon('plus') + 'Add a bill</button>'
      : '';

    const listHTML = bills.length === 0 ? '' : '' +
      '<ul class="card bill-list" aria-label="Your bills">' +
        bills.map(function (bill) {
          return '' +
            '<li class="bill-row">' +
              '<div class="bill-top">' +
                '<span class="bill-name">' + esc(bill.name) + '</span>' +
                '<span class="bill-amount">' + formatMoney(bill.amountMinor) + '</span>' +
              '</div>' +
              '<div class="bill-bottom">' +
                '<span class="bill-due">' + icon('calendar') + esc(billDueLabel(bill)) + '</span>' +
                '<span class="bill-actions">' +
                  '<button type="button" class="mini-btn" data-action="edit-bill" data-id="' + esc(bill.id) + '" aria-label="Edit ' + esc(bill.name) + '">Edit</button>' +
                  '<button type="button" class="mini-btn danger" data-action="delete-bill" data-id="' + esc(bill.id) + '" aria-label="Delete ' + esc(bill.name) + '">Delete</button>' +
                '</span>' +
              '</div>' +
            '</li>';
        }).join('') +
      '</ul>';

    const emptyHTML = (bills.length === 0 && !formOpen)
      ? emptyStateHTML({
          iconName: 'bills',
          title: 'No bills yet',
          text: 'Add rent, data, a loan, or any fixed bill for this pay period. You can edit or delete it later.',
          actionHTML: '<button type="button" class="btn btn-primary" data-action="add-bill">' + icon('plus') + 'Add your first bill</button>'
        })
      : '';

    return head + summary + formHTML + addButton + listHTML + emptyHTML;
  }

  function openBillForm(mode, id) {
    ui.billForm = { mode: mode, id: id || null };
    render();

    window.requestAnimationFrame(function () {
      const form = document.getElementById('bill-form');
      if (!form) return;
      const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      form.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      const nameInput = document.getElementById('bill-name');
      if (nameInput) nameInput.focus({ preventScroll: true });
    });
  }

  function handleBillDueTypeChange(form) {
    const checked = form.querySelector('input[name="dueType"]:checked');
    const type = checked ? checked.value : 'day';
    form.querySelectorAll('[data-due-field]').forEach(function (field) {
      field.hidden = field.getAttribute('data-due-field') !== type;
    });
    clearFieldError(form, 'dueDay');
    clearFieldError(form, 'dueDate');
  }

  function handleBillSubmit(form) {
    clearFormErrors(form);

    const data = new FormData(form);
    const name = cleanText(data.get('name'), 50);
    const amountRaw = String(data.get('amount') || '');
    const amount = parseAmountToMinor(amountRaw);
    const dueType = String(data.get('dueType') || 'day');

    let firstInvalid = null;
    const flag = function (fieldName, message) {
      setFieldError(form, fieldName, message);
      if (!firstInvalid) firstInvalid = form.querySelector('[name="' + fieldName + '"]');
    };

    if (!name) flag('name', 'Add a name for this bill.');

    if (amount === null) {
      flag('amount', amountRaw.trim() === ''
        ? 'Enter the bill amount.'
        : 'Enter an amount like 50 or 50.50.');
    } else if (amount <= 0) {
      flag('amount', 'The amount must be more than zero.');
    }

    let dueDay = null;
    let dueDate = null;

    if (dueType === 'date') {
      const dateValue = String(data.get('dueDate') || '');
      if (!dateValue) {
        flag('dueDate', 'Pick the date this bill is due.');
      } else if (!isValidISO(dateValue)) {
        flag('dueDate', 'Pick a valid date.');
      } else {
        dueDate = dateValue;
      }
    } else {
      const dayValue = String(data.get('dueDay') || '');
      const dayNumber = Number(dayValue);
      if (!dayValue || !Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 31) {
        flag('dueDay', 'Pick a day from 1 to 31.');
      } else {
        dueDay = dayNumber;
      }
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const editingBill = (ui.billForm && ui.billForm.mode === 'edit')
      ? state.bills.find(function (bill) { return bill.id === ui.billForm.id; })
      : null;

    const billFields = {
      name: name,
      amountMinor: amount,
      dueType: dueType === 'date' ? 'date' : 'day',
      dueDay: dueType === 'date' ? null : dueDay,
      dueDate: dueType === 'date' ? dueDate : null
    };

    if (editingBill) {
      Object.assign(editingBill, billFields);
    } else {
      state.bills.push(Object.assign({
        id: uid(),
        createdAt: new Date().toISOString()
      }, billFields));
    }

    recalcDaily(todayISO());
    ui.billForm = null;
    saveState();
    render();
    showToast(editingBill ? 'Bill updated.' : 'Bill added.');
  }

  function askDeleteBill(id) {
    const bill = state.bills.find(function (item) { return item.id === id; });
    if (!bill) return;

    openConfirm({
      title: 'Delete this bill?',
      bodyHTML: '<p><strong>' + esc(bill.name) + '</strong> (' + formatMoney(bill.amountMinor) + ') will be removed from your plan.</p><p>Your daily amount will be worked out again.</p>',
      confirmLabel: 'Delete bill',
      cancelLabel: 'Keep bill',
      tone: 'danger',
      onConfirm: function () {
        const removed = state.bills.find(function (item) { return item.id === id; });
        state.bills = state.bills.filter(function (item) { return item.id !== id; });
        if (ui.billForm && ui.billForm.id === id) ui.billForm = null;
        recalcDaily(todayISO());
        saveState();
        render();
        showToast('Bill deleted' + (removed ? ': ' + removed.name : '') + '.');
      }
    });
  }

  /* ======================================================================
     11. Spends screen
     ====================================================================== */

  function renderSpends() {
    const today = todayISO();
    const sorted = state.spends.slice().sort(function (a, b) {
      return b.date.localeCompare(a.date) || String(b.createdAt).localeCompare(String(a.createdAt));
    });
    const total = sumMinor(sorted);

    const head = '' +
      '<header class="page-head">' +
        '<p class="eyebrow">This pay period</p>' +
        '<h1>Spends</h1>' +
        '<p class="page-sub">Every spend you log shows up here.</p>' +
      '</header>';

    if (sorted.length === 0) {
      return head + emptyStateHTML({
        iconName: 'wallet',
        title: 'No spends yet',
        text: 'Log your first spend on the Home tab. It will show up here, and you can delete it if you make a mistake.',
        actionHTML: '<a class="btn btn-primary" href="#home">Log a spend</a>'
      });
    }

    const summary = '' +
      '<section class="card summary-grid" aria-label="Spends summary">' +
        '<div>' +
          '<p class="eyebrow">Spent this period</p>' +
          '<p class="summary-amount">' + formatMoney(total) + '</p>' +
        '</div>' +
        '<div class="summary-side">' +
          '<p class="eyebrow">Spends</p>' +
          '<p class="summary-count">' + sorted.length + '</p>' +
        '</div>' +
      '</section>';

    const groups = [];
    sorted.forEach(function (spend) {
      const last = groups[groups.length - 1];
      if (last && last.date === spend.date) last.items.push(spend);
      else groups.push({ date: spend.date, items: [spend] });
    });

    const groupsHTML = groups.map(function (group) {
      const label = formatSpendDateLabel(group.date, today);
      return '' +
        '<section class="spend-group" aria-label="Spends for ' + esc(label) + '">' +
          '<div class="group-head">' +
            '<h2>' + esc(label) + '</h2>' +
            '<span>' + formatMoney(sumMinor(group.items)) + '</span>' +
          '</div>' +
          '<ul class="card spend-list">' + group.items.map(spendRowHTML).join('') + '</ul>' +
        '</section>';
    }).join('');

    return head + summary + groupsHTML;
  }

  /* ======================================================================
     12. Past periods screen
     ====================================================================== */

  function renderPast() {
    const periods = state.periods.slice().reverse();

    const head = '' +
      '<header class="page-head">' +
        '<p class="eyebrow">Saved history</p>' +
        '<h1>Past periods</h1>' +
        '<p class="page-sub">Each period you close is saved here in a simple list.</p>' +
      '</header>';

    if (periods.length === 0) {
      return head + emptyStateHTML({
        iconName: 'past',
        title: 'No past periods yet',
        text: 'When payday comes and you start a new period, the old one will be saved here.'
      });
    }

    const cards = periods.map(function (period) {
      const range = formatMediumDateIn(period.startDate, period.country) + ' – ' + formatMediumDateIn(period.nextPayday, period.country);
      const cycleLabel = CYCLE_LABELS[period.cycle] || '';
      const spendWord = period.spendCount === 1 ? 'spend' : 'spends';

      return '' +
        '<article class="card past-card">' +
          '<div class="past-top">' +
            '<div>' +
              '<p class="eyebrow">Pay period</p>' +
              '<h2>' + esc(range) + '</h2>' +
            '</div>' +
            '<span class="pill">' + esc(cycleLabel) + '</span>' +
          '</div>' +
          '<div class="past-stats">' +
            '<div>' +
              '<span class="past-label">Safe to spend was</span>' +
              '<strong class="past-daily">' + formatMoney(period.dailyAmountMinor, period.country) + '<small> per day</small></strong>' +
            '</div>' +
            '<div class="past-right">' +
              '<span class="past-label">Spent</span>' +
              '<strong class="past-spent">' + formatMoney(period.spentMinor, period.country) + '</strong>' +
            '</div>' +
          '</div>' +
          '<p class="past-foot">' + period.spendCount + ' ' + spendWord + (period.closedEarly ? ' · Closed early' : '') + '</p>' +
        '</article>';
    }).join('');

    return head + cards;
  }

  /* ======================================================================
     13. Setup screen
     ====================================================================== */

  function renderSetup() {
    const today = todayISO();
    const needsNewPayday = state.nextPayday <= today;

    const values = {
      country: state.country,
      cycle: state.cycle,
      payday: state.nextPayday,
      takeHome: inputAmount(state.takeHomeMinor),
      savings: inputAmount(state.savingsMinor)
    };

    const head = '' +
      '<header class="page-head">' +
        '<p class="eyebrow">Your details</p>' +
        '<h1>Setup</h1>' +
        '<p class="page-sub">Change your pay, payday, savings or country. Your plan updates when you save.</p>' +
      '</header>';

    const paydayNotice = needsNewPayday
      ? '<div class="notice notice-warn" role="note">' +
          '<span class="notice-icon" aria-hidden="true">!</span>' +
          '<p>Your payday has arrived. Go to <a class="inline-link" href="#home">Home</a> to start a new period. If you edit here, pick a new payday after today.</p>' +
        '</div>'
      : '';

    const infoNotice = '' +
      '<div class="notice notice-info" role="note">' +
        '<span class="notice-icon" aria-hidden="true">i</span>' +
        '<p>Your details stay in this browser. There are no accounts and no bank linking. Editing setup keeps your bills and this period’s spends.</p>' +
      '</div>';

    return head + paydayNotice + setupFormHTML(values, false) + infoNotice;
  }

  /* ======================================================================
     14. Starting a new period and past-period storage
     ====================================================================== */

  function archiveCurrentPeriod(closedEarly) {
    const snapshot = {
      id: uid(),
      country: state.country,
      cycle: state.cycle,
      startDate: state.startDate,
      nextPayday: state.nextPayday,
      closedAt: new Date().toISOString(),
      closedEarly: Boolean(closedEarly),
      takeHomeMinor: state.takeHomeMinor,
      savingsMinor: state.savingsMinor,
      dailyAmountMinor: state.dailyAmountMinor,
      dailyDays: state.dailyDays,
      billsTotalMinor: sumMinor(state.bills),
      spentMinor: sumMinor(state.spends),
      spendCount: state.spends.length,
      bills: cloneData(state.bills),
      spends: cloneData(state.spends)
    };
    state.periods.push(snapshot);
  }

  function startNewPeriod() {
    const today = todayISO();
    const oldPayday = state.nextPayday;
    const paydayArrived = today >= oldPayday;

    archiveCurrentPeriod(!paydayArrived);

    let newStart;
    let newNext;

    if (paydayArrived) {
      // Move to the next pay date after today. If the user missed several
      // periods, skip forward until the next payday is in the future.
      newStart = oldPayday;
      newNext = advancePayday(oldPayday, state.cycle, 1);
      while (newNext <= today) {
        newStart = newNext;
        newNext = advancePayday(newNext, state.cycle, 1);
      }
    } else {
      // Closed early: keep the same next payday and start fresh today.
      newStart = today;
      newNext = oldPayday;
    }

    state.startDate = newStart;
    state.nextPayday = newNext;
    state.spends = [];
    // Monthly bills always carry over. One-time bills leave the list after
    // their date has passed. The day-of-month bills are kept for the new period.
    state.bills = state.bills.filter(function (bill) {
      return bill.dueType === 'day' || (isValidISO(bill.dueDate) && bill.dueDate >= today);
    }).map(function (bill) {
      return Object.assign({}, bill);
    });

    recalcDaily(today);
    ui.billForm = null;
    saveState();

    showToast('New period started. Your old period is saved in Past.');
    go('home');
  }

  function askReset() {
    const today = todayISO();
    const days = daysBetween(today, state.nextPayday);
    const paydayArrived = days <= 0;

    const title = paydayArrived ? 'Start a new pay period?' : 'Start a new period today?';
    let body;

    if (paydayArrived) {
      body = '<p>We will save this period in <strong>Past periods</strong> and work out your new safe-to-spend amount.</p>' +
        '<p>Your take-home pay, savings and bills carry over. Your spends start fresh.</p>' +
        (days < 0 ? '<p>Your new next payday will be the next pay date after today.</p>' : '');
    } else {
      body = '<p>Payday is not here yet. You can still close this period now and start fresh today.</p>' +
        '<p>We will save this period in <strong>Past periods</strong>. Your next payday stays the same, and your bills, take-home pay and savings carry over. Your spends start fresh.</p>';
    }

    openConfirm({
      title: title,
      bodyHTML: body,
      confirmLabel: 'Start new period',
      cancelLabel: 'Not yet',
      tone: 'primary',
      onConfirm: startNewPeriod
    });
  }

  /* ======================================================================
     15. Copy plan
     ====================================================================== */

  async function copyPlan() {
    const today = todayISO();
    if (daysBetween(today, state.nextPayday) <= 0) {
      showToast('Start a new period first.');
      return;
    }

    const text = buildPlanText(today);
    let copied = false;

    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch (error) {
        copied = false;
      }
    }

    if (!copied) copied = legacyCopy(text);

    if (copied) {
      showToast('Plan copied. Paste it into a spreadsheet.');
    } else {
      openCopyFallback(text);
    }
  }

  function legacyCopy(text) {
    let area = null;
    try {
      area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '0';
      area.style.left = '-9999px';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.focus();
      area.select();
      area.setSelectionRange(0, text.length);
      return document.execCommand('copy');
    } catch (error) {
      return false;
    } finally {
      if (area && area.parentNode) area.parentNode.removeChild(area);
    }
  }

  function openCopyFallback(text) {
    if (els.copyDialog.open) els.copyDialog.close();
    els.copyText.value = text;
    els.copyDialog.showModal();
    window.requestAnimationFrame(function () {
      els.copyText.focus();
      els.copyText.select();
      els.copyText.scrollTop = 0;
    });
  }

  /* ======================================================================
     16. Form error and dialog helpers
     ====================================================================== */

  function setFieldError(form, name, message) {
    const errorEl = form.querySelector('[data-error-for="' + name + '"]');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.hidden = false;
    }
    form.querySelectorAll('[name="' + name + '"]').forEach(function (field) {
      field.setAttribute('aria-invalid', 'true');
      const moneyWrap = field.closest('.money-input');
      if (moneyWrap) moneyWrap.classList.add('is-invalid');
    });
  }

  function clearFieldError(form, name) {
    const errorEl = form.querySelector('[data-error-for="' + name + '"]');
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
    form.querySelectorAll('[name="' + name + '"]').forEach(function (field) {
      field.removeAttribute('aria-invalid');
      const moneyWrap = field.closest('.money-input');
      if (moneyWrap) moneyWrap.classList.remove('is-invalid');
    });
  }

  function clearFormErrors(form) {
    form.querySelectorAll('[data-error-for]').forEach(function (errorEl) {
      errorEl.textContent = '';
      errorEl.hidden = true;
    });
    form.querySelectorAll('[aria-invalid="true"]').forEach(function (field) {
      field.removeAttribute('aria-invalid');
    });
    form.querySelectorAll('.money-input.is-invalid').forEach(function (wrap) {
      wrap.classList.remove('is-invalid');
    });
  }

  function showToast(message) {
    if (!els || !els.toast) return;
    window.clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    toastTimer = window.setTimeout(function () {
      els.toast.classList.remove('is-visible');
    }, 3000);
  }

  function openConfirm(options) {
    if (els.confirmDialog.open) els.confirmDialog.close();
    pendingConfirm = options.onConfirm || null;
    els.confirmTitle.textContent = options.title || '';
    els.confirmBody.innerHTML = options.bodyHTML || '';
    els.confirmCancel.textContent = options.cancelLabel || 'Cancel';
    els.confirmOk.textContent = options.confirmLabel || 'Yes';
    els.confirmOk.className = 'btn ' + (options.tone === 'danger' ? 'btn-danger' : 'btn-primary');
    els.confirmDialog.showModal();
    // Put focus on the safe choice first.
    els.confirmCancel.focus();
  }

  /* ======================================================================
     17. Shared markup helpers
     ====================================================================== */

  function emptyStateHTML(options) {
    return '' +
      '<section class="card empty-state" aria-label="' + esc(options.title) + '">' +
        '<div class="empty-icon">' + icon(options.iconName) + '</div>' +
        '<h2>' + esc(options.title) + '</h2>' +
        '<p>' + esc(options.text) + '</p>' +
        (options.actionHTML || '') +
      '</section>';
  }

  function storageNoticeHTML() {
    if (storageOK) return '';
    return '' +
      '<div class="notice notice-warn" role="alert">' +
        '<span class="notice-icon" aria-hidden="true">!</span>' +
        '<p><strong>This browser is not saving your data right now.</strong> Keep this page open, or check your private browsing settings, so your plan is not lost when you close the tab.</p>' +
      '</div>';
  }

  /* ======================================================================
     18. Navigation and rendering
     ====================================================================== */

  function getTab() {
    const hash = String(window.location.hash || '').replace(/^#\/?/, '').toLowerCase();
    return TABS.indexOf(hash) !== -1 ? hash : 'home';
  }

  function go(tab) {
    if (window.location.hash === '#' + tab) {
      render();
    } else {
      window.location.hash = tab;
    }
  }

  function buildNav() {
    els.tabbar.innerHTML = NAV_ITEMS.map(function (item) {
      return '<a class="tab" href="#' + item.tab + '" data-tab="' + item.tab + '">' +
        icon(item.icon) + '<span>' + item.label + '</span></a>';
    }).join('');
  }

  function updateNav(activeTab) {
    els.tabbar.hidden = !state.configured;
    els.tabbar.querySelectorAll('.tab').forEach(function (link) {
      if (link.getAttribute('data-tab') === activeTab) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function render() {
    todayAtRender = todayISO();

    if (!state.configured) {
      const country = detectCountry();
      const values = {
        country: country,
        cycle: COUNTRIES[country].defaultCycle,
        payday: '',
        takeHome: '',
        savings: ''
      };
      els.main.innerHTML = storageNoticeHTML() + onboardingHTML(values);
      updateNav(null);
      return;
    }

    const tab = getTab();
    const renderers = {
      home: renderHome,
      bills: renderBills,
      spends: renderSpends,
      past: renderPast,
      setup: renderSetup
    };

    els.main.innerHTML = storageNoticeHTML() + renderers[tab]();
    updateNav(tab);
    ui.lastTab = tab;
  }

  function checkDayChange() {
    const today = todayISO();
    if (today === todayAtRender) return;
    if (!state.configured) return;
    render();
  }

  /* ======================================================================
     19. Events
     ====================================================================== */

  function handleClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target || !els.main.contains(target)) return;

    const action = target.getAttribute('data-action');
    const id = target.getAttribute('data-id');

    switch (action) {
      case 'add-bill':
        openBillForm('add');
        break;
      case 'edit-bill':
        if (id) openBillForm('edit', id);
        break;
      case 'cancel-bill':
        ui.billForm = null;
        render();
        break;
      case 'delete-bill':
        if (id) askDeleteBill(id);
        break;
      case 'delete-spend':
        if (id) askDeleteSpend(id);
        break;
      case 'copy-plan':
        copyPlan();
        break;
      case 'ask-reset':
        askReset();
        break;
      case 'cancel-setup':
        go('home');
        break;
      default:
        break;
    }
  }

  function handleSubmit(event) {
    const form = event.target;
    if (!form || !form.id) return;

    if (form.id === 'setup-form') {
      event.preventDefault();
      handleSetupSubmit(form);
    } else if (form.id === 'spend-form') {
      event.preventDefault();
      handleSpendSubmit(form);
    } else if (form.id === 'bill-form') {
      event.preventDefault();
      handleBillSubmit(form);
    }
  }

  function handleChange(event) {
    const target = event.target;
    if (target.id === 'setup-country') {
      handleCountryChange(target);
    } else if (target.name === 'dueType' && target.form) {
      handleBillDueTypeChange(target.form);
    }
  }

  function handleHashChange() {
    if (!state.configured) return;
    const tab = getTab();

    if (ui.lastTab !== tab) {
      window.scrollTo(0, 0);
      if (tab !== 'bills') ui.billForm = null;
    }
    render();
  }

  function bindEvents() {
    els.main.addEventListener('click', handleClick);
    els.main.addEventListener('submit', handleSubmit);
    els.main.addEventListener('change', handleChange);

    els.brand.addEventListener('click', function (event) {
      if (!state.configured) {
        event.preventDefault();
        return;
      }
      if (getTab() === 'home') {
        const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    });

    els.tabbar.addEventListener('click', function (event) {
      const link = event.target.closest('a[data-tab]');
      if (!link) return;
      if (link.getAttribute('data-tab') === getTab()) {
        if (ui.billForm) {
          ui.billForm = null;
          render();
        }
        const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    });

    els.confirmCancel.addEventListener('click', function () {
      pendingConfirm = null;
      els.confirmDialog.close();
    });

    els.confirmOk.addEventListener('click', function () {
      const action = pendingConfirm;
      pendingConfirm = null;
      els.confirmDialog.close();
      if (typeof action === 'function') action();
    });

    els.confirmDialog.addEventListener('click', function (event) {
      if (event.target === els.confirmDialog) {
        pendingConfirm = null;
        els.confirmDialog.close();
      }
    });

    els.confirmDialog.addEventListener('cancel', function () {
      pendingConfirm = null;
    });

    els.copyClose.addEventListener('click', function () {
      els.copyDialog.close();
    });

    els.copyDialog.addEventListener('click', function (event) {
      if (event.target === els.copyDialog) els.copyDialog.close();
    });

    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('focus', checkDayChange);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) checkDayChange();
    });
    window.setInterval(checkDayChange, 30000);
  }

  /* ======================================================================
     20. Offline support and start
     ====================================================================== */

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;

    const register = function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {
        // The app still works without offline caching.
      });
    };

    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register);
  }

  function init() {
    els = {
      main: document.getElementById('main'),
      tabbar: document.getElementById('tabbar'),
      brand: document.getElementById('brand-link'),
      confirmDialog: document.getElementById('confirm-dialog'),
      confirmTitle: document.getElementById('confirm-title'),
      confirmBody: document.getElementById('confirm-body'),
      confirmCancel: document.getElementById('confirm-cancel'),
      confirmOk: document.getElementById('confirm-ok'),
      copyDialog: document.getElementById('copy-dialog'),
      copyText: document.getElementById('copy-text'),
      copyClose: document.getElementById('copy-close'),
      toast: document.getElementById('toast')
    };

    state = loadState();
    buildNav();
    bindEvents();
    render();
    registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
