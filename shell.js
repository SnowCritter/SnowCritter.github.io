(function () {
    'use strict';

    var view = document.getElementById('view');
    if (!view) return;

    var DEFAULT = '/center.html';

    // the hash comes from whoever wrote the link, so only frame this site's own
    // pages; anything else (other sites, javascript:, the shell itself) gets DEFAULT
    function safePage(raw) {
        var fallback = location.origin + DEFAULT;
        try {
            var url = new URL(raw || DEFAULT, location.origin);
            var ownSite = url.href.indexOf(location.origin + '/') === 0;
            var isShell = /^\/+(index(\.html)?)?$/.test(url.pathname);
            return ownSite && !isShell ? url.href : fallback;
        } catch (e) {
            return fallback;
        }
    }

    var initial = safePage(location.hash.slice(1));
    if (initial !== view.src) {
        view.src = initial;
    }

    // mirror the framed page into the shell URL/title; replaceState lets
    // back/forward ride the iframe's own history without reloading the shell
    view.addEventListener('load', function () {
        try {
            var path = view.contentWindow.location.pathname;
            history.replaceState(null, '', '#' + path);
            var t = view.contentDocument && view.contentDocument.title;
            if (t) document.title = t;
            window.scrollTo(0, 0);
        } catch (e) {}
    });
})();
