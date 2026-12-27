// Visit counting. Each page view is reported to our own small counter (a
// Cloudflare Worker); nothing is stored on the visitor's side. Runs in the shell,
// because the shell loads once per visit while the pages change inside its iframe.
//
// To leave a browser of your own out of the counts, open snowcritter.com/?skipme=1
// in it once (and ?skipme=0 to be counted again).
(function () {
    'use strict';

    // the counter's address; empty = no counting
    var COUNTER = 'https://visits.snowcritter.workers.dev';

    try {
        var choice = /[?&]skipme=([01])/.exec(location.search);
        if (choice) localStorage.setItem('skipMe', choice[1]);
        if (localStorage.getItem('skipMe') === '1') return;
    } catch (e) {}

    var view = document.getElementById('view');
    if (!COUNTER || !view || navigator.webdriver) return;

    // where the visitor came from. Content pages opened directly save it before
    // they bounce into the shell (see _layouts/default.html)
    var cameFrom = document.referrer;
    try {
        var saved = sessionStorage.getItem('cameFrom');
        if (saved !== null) cameFrom = saved;
        sessionStorage.removeItem('cameFrom');
    } catch (e) {}

    var first = true;
    var waiting = [];

    // hold views until the tab has actually been looked at
    function send() {
        if (document.visibilityState === 'hidden') return;
        while (waiting.length) {
            fetch(COUNTER + '/hit', { method: 'POST', body: waiting.shift(), keepalive: true }).catch(function () {});
        }
    }

    view.addEventListener('load', function () {
        try {
            var path = view.contentWindow.location.pathname;
            if (path === 'blank') return;
            // only the first page of a visit has an outside origin
            waiting.push(JSON.stringify({ path: path, entry: first, from: first ? cameFrom : '' }));
            first = false;
        } catch (e) { return; }
        send();
    });
    document.addEventListener('visibilitychange', send);
})();
