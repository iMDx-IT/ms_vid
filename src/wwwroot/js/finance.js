// iMDx Finance caller verification page logic
(function () {
    var qrcode = new QRCode("qrcode", { width: 180, height: 180 });
    var $ = function (id) { return document.getElementById(id); };

    function show(panel) {
        ['start-panel', 'request-panel', 'result-panel'].forEach(function (p) { $(p).hidden = (p !== panel); });
    }
    function setStatus(msg) { $('status').textContent = msg; }
    function errText(e) {
        if (!e) return 'Unknown error.';
        if (typeof e === 'string') return e;
        if (e.error_description) return e.error_description;
        if (e.message) return e.message;
        return JSON.stringify(e);
    }

    function fail(reason) {
        $('result-ok').hidden = true;
        $('result-fail').hidden = false;
        $('fail-reason').textContent = reason;
        show('result-panel');
    }

    function onDrawQRCode(requestType, id, url) {
        qrcode.clear();
        qrcode.makeCode(url);
        $('caller-link').value = window.location.origin + '/r/' + id;
        setStatus('Waiting for the caller to open the link...');
        show('request-panel');
    }
    function onDeepLink(requestType, id, url) {
        // This page is meant for a PC.  On a phone, just show the link.
        onDrawQRCode(requestType, id, url);
    }
    function onRetrieved() {
        setStatus('The caller opened the request.  Waiting for them to share their card...');
    }
    function onVerified(id) {
        setStatus('Card shared.  Checking it...');
        fetch('/api/processpresentedcredentials/' + id, { method: 'POST' })
            .then(function (r) { return r.text(); })
            .then(function (t) {
                var r = t ? JSON.parse(t) : {};
                if (r.status === 'user_authenticated') {
                    $('r-name').textContent = r.displayName || '';
                    $('r-title').textContent = r.jobTitle || '';
                    $('r-email').textContent = r.email || '';
                    $('r-time').textContent = new Date().toLocaleString();
                    if (r.photo) {
                        var p = r.photo; try { p = decodeURIComponent(p); } catch (e) { } p = p.replace(/-/g, '+').replace(/_/g, '/');
                        $('r-photo').src = 'data:image/jpeg;base64,' + p;
                        $('r-photo').hidden = false;
                    } else {
                        $('r-photo').hidden = true;
                    }
                    $('result-fail').hidden = true;
                    $('result-ok').hidden = false;
                    show('result-panel');
                } else {
                    fail(errText(r));
                }
            })
            .catch(function (e) { fail(errText(e)); });
    }
    function onError(a, b) { fail(errText(b || a)); }

    var requestService = new RequestService(onDrawQRCode, onDeepLink, onRetrieved, onVerified, function () { }, function () { }, onError, 2000);

    $('start').addEventListener('click', function () {
        $('start').disabled = true;
        setStatus('Creating the request...');
        requestService.createPresentationRequest();
        setTimeout(function () { $('start').disabled = false; }, 3000);
    });
    $('copy').addEventListener('click', function () {
        var v = $('caller-link').value;
        if (navigator.clipboard) { navigator.clipboard.writeText(v); } else { $('caller-link').select(); document.execCommand('copy'); }
        $('copy').textContent = 'Copied';
        setTimeout(function () { $('copy').textContent = 'Copy'; }, 2000);
    });
    $('cancel').addEventListener('click', function () { window.location.reload(); });
    $('again').addEventListener('click', function () { window.location.reload(); });
})();
