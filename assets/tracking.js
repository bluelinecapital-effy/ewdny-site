/* EWD NY Tracking, Attribution & Phone Sync Layer (config-driven, zero invented IDs) */
(function () {
  'use strict';
  var CFG = window.EWDNY_CONFIG || {};
  var ATTR_KEYS = ['gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  var STORAGE_KEY = 'ewdny_attribution_v1';
  var COOKIE_NAME = 'ewdny_attr';
  var TTL_DAYS = 90;
  var TTL_MS = TTL_DAYS * 86400 * 1000;
  var lastClickTs = 0;

  window.dataLayer = window.dataLayer || [];

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'ewd_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
  }

  function readCookie(name) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    if (!m) return null;
    try { return JSON.parse(decodeURIComponent(m[1])); } catch (_) { return null; }
  }

  function writeCookie(name, obj) {
    try {
      var val = encodeURIComponent(JSON.stringify(obj));
      var secure = location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = name + '=' + val + '; Max-Age=' + (TTL_DAYS * 86400) + '; Path=/; SameSite=Lax' + secure;
    } catch (_) {}
  }

  function readStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && parsed._exp && Date.now() > parsed._exp) {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return parsed;
    } catch (_) { return null; }
  }

  function writeStorage(obj) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(obj)); } catch (_) {}
  }

  function captureAttribution() {
    var params = new URLSearchParams(location.search);
    var existing = readStorage() || readCookie(COOKIE_NAME) || {};
    var fresh = {};
    var hasNewClickId = false;

    ATTR_KEYS.forEach(function (k) {
      var v = params.get(k);
      if (v) {
        fresh[k] = v.slice(0, 256);
        if (k === 'gclid' || k === 'gbraid' || k === 'wbraid') hasNewClickId = true;
      }
    });

    var merged = Object.assign({}, existing, fresh);
    if (hasNewClickId || !merged.landing_page) {
      merged.landing_page = location.pathname;
      merged.first_seen = merged.first_seen || new Date().toISOString();
    }
    merged.last_seen = new Date().toISOString();
    merged._exp = Date.now() + TTL_MS;

    if (Object.keys(fresh).length > 0 || !existing._exp) {
      writeStorage(merged);
      writeCookie(COOKIE_NAME, merged);
    }
    return merged;
  }

  var attribution = captureAttribution();
  window.EWDNY_ATTRIBUTION = attribution;

  // Keep visible phone numbers and tel: links synchronized (including CallRail swaps)
  window.EWDNY_SYNC_PHONE = function (displayPhone, telHref) {
    var cleanHref = telHref || ('+' + String(displayPhone).replace(/\D/g, '').replace(/^(\d{10})$/, '1$1'));
    document.querySelectorAll('a[href^="tel:"]').forEach(function (a) {
      a.setAttribute('href', 'tel:' + cleanHref);
      var aria = a.getAttribute('aria-label');
      if (aria && /\d{3}.*\d{4}/.test(aria)) {
        a.setAttribute('aria-label', aria.replace(/\(?\d{3}\)?[-\s.]?\d{3}[-\s.]?\d{4}/g, displayPhone));
      }
    });
  };

  var pageCtx = window.EWDNY_PAGE || { page_type: 'site' };
  window.dataLayer.push(Object.assign({
    event: 'ewdny_page_context',
    event_id: uuid(),
    page_path: location.pathname,
    page_title: document.title
  }, pageCtx, attribution));

  function getPlacement(el) {
    if (el.closest('.mobile-cta')) return 'sticky_mobile_cta';
    if (el.closest('header')) return 'header';
    if (el.closest('.poster')) return 'hero';
    if (el.closest('.dispatch')) return 'dispatch';
    if (el.closest('.process-section')) return 'process';
    if (el.closest('.faq-section')) return 'faq';
    if (el.closest('.contact-section')) return 'contact';
    if (el.closest('footer')) return 'footer';
    return 'body';
  }

  // Keep dial links synchronized when Google Ads or CallRail changes the displayed number.
  var phonePattern = /(?:\+?1[\s.-]*)?(?:\(\d{3}\)|\d{3})[\s.-]*\d{3}[\s.-]*\d{4}/;
  var displayedPhones = new WeakMap();
  function phoneDigits(value) {
    var d = String(value || '').replace(/\D/g, '');
    if (d.length === 10) d = '1' + d;
    return d.length === 11 && d.charAt(0) === '1' ? d : '';
  }
  function displayedPhone(a) {
    var m = (a.textContent || '').match(phonePattern);
    return m ? phoneDigits(m[0]) : '';
  }
  function setDialLink(a, digits) {
    var href = 'tel:+' + digits;
    if (a.getAttribute('href') !== href) a.setAttribute('href', href);
    var aria = a.getAttribute('aria-label');
    if (aria && phonePattern.test(aria)) {
      var formatted = '(' + digits.slice(1, 4) + ') ' + digits.slice(4, 7) + '-' + digits.slice(7);
      var next = aria.replace(phonePattern, formatted);
      if (next !== aria) a.setAttribute('aria-label', next);
    }
  }
  function syncDisplayedPhones(initial) {
    var links = [].slice.call(document.querySelectorAll('a[href^="tel:"]'));
    var replacement = '';
    links.forEach(function (a) {
      var current = displayedPhone(a);
      var previous = displayedPhones.has(a) ? displayedPhones.get(a) : phoneDigits(a.getAttribute('href'));
      displayedPhones.set(a, current);
      if (!initial && current && current !== previous) {
        setDialLink(a, current);
        replacement = current;
      }
    });
    if (replacement) {
      links.forEach(function (a) {
        if (!displayedPhone(a)) setDialLink(a, replacement);
      });
    }
  }
  function initPhoneSync() {
    syncDisplayedPhones(true);
    if ('MutationObserver' in window) {
      new MutationObserver(function () { syncDisplayedPhones(false); })
        .observe(document.body, {childList:true, subtree:true, characterData:true});
    }
  }
  if (document.body) initPhoneSync();
  else document.addEventListener('DOMContentLoaded', initPhoneSync);
  document.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('a[href^="tel:"]')) syncDisplayedPhones(false);
  }, true);

  // Stage 1 (Micro): call_click — debounced 5s to dedupe accidental double-taps, NEVER counted as a qualified lead or booked job
  // Stages 2-5 (connected_call, qualified_lead, booked_job, job_revenue) are server-side / CallRail / CRM OCI only, deduped by call_id or job_id
  document.addEventListener('click', function (e) {
    var link = e.target && e.target.closest ? e.target.closest('a[href^="tel:"]') : null;
    if (!link) return;
    var now = Date.now();
    if (now - lastClickTs < 5000) return; // 5-second dedupe window for rapid double-taps
    lastClickTs = now;
    var payload = {
      event: 'call_click',
      event_id: uuid(),
      conversion_stage: 'call_click',
      is_qualified_conversion: false,
      phone_number: (link.getAttribute('href') || '').replace(/^tel:/, ''),
      click_placement: getPlacement(link),
      campaign: pageCtx.campaign || '',
      ad_group: pageCtx.ad_group || '',
      emergency_type: pageCtx.emergency_type || '',
      location: pageCtx.location || '',
      gclid: attribution.gclid || '',
      gbraid: attribution.gbraid || '',
      wbraid: attribution.wbraid || '',
      utm_source: attribution.utm_source || '',
      utm_medium: attribution.utm_medium || '',
      utm_campaign: attribution.utm_campaign || '',
      utm_term: attribution.utm_term || '',
      utm_content: attribution.utm_content || ''
    };
    window.dataLayer.push(payload);
    if (typeof window.gtag === 'function') {
      window.gtag('event', 'call_click', payload);
    }
    if (typeof window.gtag === 'function' && CFG.googleAdsConversionId === 'AW-18668621665') {
      window.gtag('event', 'conversion', { send_to: 'AW-18668621665/PpRuCM-_0tkdEOGe8sVF' });
    }
  });

  // Conditionally load GTM, GA4/Google Ads, and CallRail DNI ONLY when configured
  if (CFG.gtmContainerId) {
    (function (w, d, s, l, i) {
      w[l] = w[l] || [];
      w[l].push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
      var f = d.getElementsByTagName(s)[0], j = d.createElement(s);
      j.async = true;
      j.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(i);
      f.parentNode.insertBefore(j, f);
    })(window, document, 'script', 'dataLayer', CFG.gtmContainerId);
  } else if (CFG.ga4MeasurementId || CFG.googleAdsConversionId) {
    if (!window.__ewdnyGtagInitialized) {
      window.__ewdnyGtagInitialized = true;
      var primaryId = CFG.ga4MeasurementId || CFG.googleAdsConversionId;
      if (!document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) {
        var s = document.createElement('script');
        s.async = true;
        s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(primaryId);
        document.head.appendChild(s);
      }
      if (typeof window.gtag !== 'function') {
        window.gtag = function () { window.dataLayer.push(arguments); };
      }
      window.gtag('js', new Date());
      if (CFG.ga4MeasurementId) window.gtag('config', CFG.ga4MeasurementId);
      if (CFG.googleAdsConversionId) {
        window.gtag('config', CFG.googleAdsConversionId);
        if (CFG.googleAdsConversionId === 'AW-18668621665') {
          window.gtag('config', 'AW-18668621665/llKwCMy_0tkdEOGe8sVF', { phone_conversion_number: '(516) 970-4641' });
        }
      }
    }
  }

  if (CFG.callRailSwapScriptUrl) {
    var cr = document.createElement('script');
    cr.async = true;
    cr.src = CFG.callRailSwapScriptUrl;
    document.head.appendChild(cr);
  }
})();
