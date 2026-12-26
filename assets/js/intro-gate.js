/* Starts a visit with an intro film, which ends on the page that loaded this script.
   Software portfolio: /developers-room/. The games portfolio loads this same file and names its own
   page, film and mark in data-home, data-film and data-mark.
   Runs before anything is drawn. Every doubt means "stay here", so the portfolio is never out of reach:
   - only a fresh visit goes to the film, not reload, Back, or a link to a section;
   - anything added to a shared link (fbclid, utm tags and the like) is ignored; ?stay=... skips the film;
   - whoever comes from the film, or from any other page of this site, stays;
   - the mark in sessionStorage allows one trip at most, so the two pages can never send a visitor in circles;
   - without sessionStorage there is no trip at all; search engines and automated tools stay too. */
(function () {
  'use strict';
  var data = document.currentScript.dataset;
  var HOME = data.home || '/';
  var MARK = data.mark || 'cosmos.film';
  var FILM = data.film || '/developers-room/';
  try {
    // the trip is used up on every arrival, so opening the address again plays the film again
    var travelled = sessionStorage.getItem(MARK);
    sessionStorage.removeItem(MARK);
    // the film preloads this page in the background; that copy has its own storage, so clear the real one when shown
    if (document.prerendering) {
      document.addEventListener('prerenderingchange', function () { sessionStorage.removeItem(MARK); }, { once: true });
      return;
    }
    var nav = performance.getEntriesByType('navigation')[0];
    if (!nav || nav.type !== 'navigate') return;
    if (location.pathname !== HOME && location.pathname !== HOME + 'index.html') return;
    if (location.hash) return;
    if (new URLSearchParams(location.search).has('stay')) return;
    if (document.referrer && new URL(document.referrer).origin === location.origin) return;
    if (/bot|crawl|spider|slurp|preview|facebookexternalhit|lighthouse/i.test(navigator.userAgent)) return;
    if (travelled) return;
    sessionStorage.setItem(MARK, '1');
    location.replace(FILM);
  } catch (e) {
    /* storage or navigation data unavailable: stay on the portfolio */
  }
})();
