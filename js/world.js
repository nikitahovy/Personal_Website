/* ==========================================================================
   HOVY OS — world.js
   Grows the meadow, sows the wind, moulds the keyboard, and drives the camera
   that walks you from the wide vista up to the machine.
   ========================================================================== */
(function () {
    'use strict';

    var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var SVGNS = 'http://www.w3.org/2000/svg';

    function rand(a, b) { return a + Math.random() * (b - a); }

    function makeSvg(w, h) {
        var svg = document.createElementNS(SVGNS, 'svg');
        svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
        svg.setAttribute('width', w);
        svg.setAttribute('height', h);
        svg.setAttribute('preserveAspectRatio', 'none');
        return svg;
    }

    function makeGroup(swayMin, swayMax) {
        var g = document.createElementNS(SVGNS, 'g');
        if (!REDUCED) {
            // Neighbouring clumps drift out of phase — reads as a gust
            g.style.animationDuration = rand(swayMin, swayMax).toFixed(2) + 's';
            g.style.animationDelay = (-rand(0, 6)).toFixed(2) + 's';
        }
        return g;
    }

    function path(d, cls) {
        var p = document.createElementNS(SVGNS, 'path');
        p.setAttribute('d', d);
        if (cls) p.setAttribute('class', cls);
        return p;
    }

    /* ====================================================================
       Grass
       Blades are drawn at true stage pixels and regrown on resize, so they
       never stretch. The stage is ~4x the viewport, so spacing and blade
       widths are scaled up to match — at the wide zoom they collapse back
       into a fine texture.
       ==================================================================== */
    function growGrass(host, opts) {
        if (!host) return;
        var w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;

        var svg = makeSvg(w, h);
        var perGroup = 10;
        var total = Math.ceil(w / opts.spacing);
        var groups = Math.max(1, Math.ceil(total / perGroup));

        for (var g = 0; g < groups; g++) {
            var grp = makeGroup(opts.swayMin, opts.swayMax);
            for (var i = 0; i < perGroup; i++) {
                var idx = g * perGroup + i;
                if (idx >= total) break;

                var x = idx * opts.spacing + rand(-opts.spacing * 0.4, opts.spacing * 0.4);
                var bh = rand(opts.hMin, opts.hMax) * h;
                var bw = rand(opts.wMin, opts.wMax);
                var lean = rand(-opts.lean, opts.lean);

                var d = 'M' + (x - bw) + ' ' + h +
                        ' Q' + (x - bw * 0.25) + ' ' + (h - bh * 0.55) +
                        ' ' + (x + lean) + ' ' + (h - bh) +
                        ' Q' + (x + bw * 0.35) + ' ' + (h - bh * 0.5) +
                        ' ' + (x + bw) + ' ' + h + ' Z';

                // Sunlit and shaded blades mixed in give the band depth
                var cls = null;
                if (opts.tips) {
                    var roll = Math.random();
                    if (roll < 0.20) cls = 'tuft-tip';
                    else if (roll < 0.44) cls = 'tuft-dark';
                }
                grp.appendChild(path(d, cls));
            }
            svg.appendChild(grp);
        }
        host.replaceChildren(svg);
    }

    /* ====================================================================
       Clouds
       A cumulus is built from overlapping circles rather than one outline —
       the union gives real lobed volume, and a copy nudged downward behind
       it becomes the shaded underside. A single scalloped path reads as a
       cut-out bar; this reads as weather.
       ==================================================================== */
    function circle(cx, cy, r) {
        var c = document.createElementNS(SVGNS, 'circle');
        c.setAttribute('cx', cx.toFixed(1));
        c.setAttribute('cy', cy.toFixed(1));
        c.setAttribute('r', r.toFixed(1));
        return c;
    }

    function cloudLobes(cx, baseY, rx, ry) {
        var lobes = [];
        var n = 9 + ((Math.random() * 5) | 0);
        for (var i = 0; i < n; i++) {
            var t = n === 1 ? 0.5 : i / (n - 1);
            var x = cx - rx + 2 * rx * t;
            var bump = Math.sin(t * Math.PI);
            var r = ry * (0.30 + 0.80 * bump) * rand(0.78, 1.22);
            lobes.push([x + rand(-rx * 0.04, rx * 0.04), baseY - r * 0.62, r]);
        }
        // two heavy shoulders give the mass a top-heavy cumulus profile
        lobes.push([cx - rx * 0.22, baseY - ry * 0.95, ry * 0.82]);
        lobes.push([cx + rx * 0.20, baseY - ry * 0.82, ry * 0.70]);
        return lobes;
    }

    function buildClouds() {
        var host = document.getElementById('clouds');
        if (!host) return;
        var w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;

        host.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
        var frag = document.createDocumentFragment();

        var count = 6;
        for (var i = 0; i < count; i++) {
            var cx = (i + rand(0.15, 0.85)) * (w / count);
            var baseY = rand(0.24, 0.78) * h;
            var scale = rand(0.62, 1.15);
            var rx = w * 0.11 * scale;
            var ry = h * 0.15 * scale;

            var lobes = cloudLobes(cx, baseY, rx, ry);

            var g = document.createElementNS(SVGNS, 'g');
            g.setAttribute('class', 'cloud');
            if (!REDUCED) {
                g.style.animationDuration = rand(170, 280).toFixed(0) + 's';
                g.style.animationDelay = (-rand(0, 200)).toFixed(0) + 's';
            }
            // further-back clouds sit smaller, paler and higher
            g.style.opacity = (0.72 + 0.28 * scale).toFixed(2);

            var shade = document.createElementNS(SVGNS, 'g');
            shade.setAttribute('class', 'cloud-shade');
            shade.setAttribute('transform', 'translate(0,' + (ry * 0.22).toFixed(1) + ')');
            var lit = document.createElementNS(SVGNS, 'g');
            lit.setAttribute('class', 'cloud-lit');

            lobes.forEach(function (l) {
                shade.appendChild(circle(l[0], l[1], l[2]));
                lit.appendChild(circle(l[0], l[1], l[2]));
            });

            g.appendChild(shade);
            g.appendChild(lit);
            frag.appendChild(g);
        }
        host.replaceChildren(frag);
    }

    /* ====================================================================
       Wildflowers — a stem and a head, scattered through the near grass
       ==================================================================== */
    function growFlowers(host, opts) {
        if (!host) return;
        var w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;

        var svg = makeSvg(w, h);
        var kinds = ['fl-a', 'fl-b', 'fl-c'];
        var perGroup = 6;
        var total = Math.ceil(w / opts.spacing);
        var groups = Math.max(1, Math.ceil(total / perGroup));

        for (var g = 0; g < groups; g++) {
            var grp = makeGroup(4.5, 8);
            for (var i = 0; i < perGroup; i++) {
                var idx = g * perGroup + i;
                if (idx >= total) break;

                var x = idx * opts.spacing + rand(-opts.spacing * 0.45, opts.spacing * 0.45);
                var sh = rand(0.34, 0.78) * h;
                var lean = rand(-10, 10);
                var r = rand(opts.rMin, opts.rMax);

                grp.appendChild(path(
                    'M' + x + ' ' + h + ' Q' + (x + lean * 0.4) + ' ' + (h - sh * 0.6) +
                    ' ' + (x + lean) + ' ' + (h - sh), 'fl-stem'));

                var c = document.createElementNS(SVGNS, 'circle');
                c.setAttribute('cx', (x + lean).toFixed(1));
                c.setAttribute('cy', (h - sh).toFixed(1));
                c.setAttribute('r', r.toFixed(1));
                c.setAttribute('class', kinds[(Math.random() * kinds.length) | 0]);
                grp.appendChild(c);
            }
            svg.appendChild(grp);
        }
        host.replaceChildren(svg);
    }

    /* ====================================================================
       Bushes — low rounded clumps along the ridge behind the machine
       ==================================================================== */
    function growBushes(host, opts) {
        if (!host) return;
        var w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;

        var svg = makeSvg(w, h);
        var total = Math.ceil(w / opts.spacing);

        for (var i = 0; i < total; i++) {
            var grp = makeGroup(6, 10);
            var cx = i * opts.spacing + rand(-opts.spacing * 0.3, opts.spacing * 0.3);
            var rx = rand(opts.rxMin, opts.rxMax);
            var ry = rand(0.4, 0.9) * h;

            // bumpy dome, flat base
            var d = 'M' + (cx - rx) + ' ' + h;
            var lobes = 5;
            for (var k = 0; k <= lobes; k++) {
                var t = k / lobes;
                var px = cx - rx + 2 * rx * t;
                var py = h - ry * (0.35 + 0.85 * Math.sin(t * Math.PI)) * rand(0.85, 1.15);
                d += ' Q' + (px - rx / lobes * 0.5) + ' ' + (py - ry * 0.12) + ' ' + px + ' ' + py;
            }
            d += ' L' + (cx + rx) + ' ' + h + ' Z';
            grp.appendChild(path(d));
            svg.appendChild(grp);
        }
        host.replaceChildren(svg);
    }

    /* ====================================================================
       Seeds drifting on the wind
       ==================================================================== */
    function sowSeeds() {
        var host = document.getElementById('seeds');
        if (!host || REDUCED) return;
        var frag = document.createDocumentFragment();
        for (var i = 0; i < 18; i++) {
            var s = document.createElement('span');
            s.className = 'seed';
            s.style.top = rand(28, 82).toFixed(1) + '%';
            s.style.left = rand(-6, 96).toFixed(1) + '%';
            s.style.animationDuration = rand(24, 52).toFixed(1) + 's';
            s.style.animationDelay = (-rand(0, 50)).toFixed(1) + 's';
            var size = rand(5, 11).toFixed(1);   // stage px — tiny once zoomed out
            s.style.width = size + 'px';
            s.style.height = size + 'px';
            s.style.opacity = rand(0.45, 0.95).toFixed(2);
            frag.appendChild(s);
        }
        host.replaceChildren(frag);
    }

    /* ====================================================================
       Keyboard — a wedge-case layout, purely cosmetic
       ==================================================================== */
    function buildKeyboard() {
        var host = document.getElementById('keyboard');
        if (!host || host.childElementCount) return;
        var rows = [
            { n: 13 },
            { n: 13, wideLast: true },
            { n: 12, wideLast: true },
            { n: 11, wideFirst: true, wideLast: true },
            { n: 3, space: true }
        ];
        var frag = document.createDocumentFragment();
        rows.forEach(function (row) {
            var r = document.createElement('div');
            r.className = 'key-row';
            if (row.space) {
                for (var a = 0; a < row.n; a++) r.appendChild(key());
                r.appendChild(key('key-space'));
                for (var b = 0; b < row.n; b++) r.appendChild(key());
            } else {
                for (var i = 0; i < row.n; i++) {
                    var cls = '';
                    if (row.wideFirst && i === 0) cls = 'key-wide';
                    if (row.wideLast && i === row.n - 1) cls = 'key-wide';
                    r.appendChild(key(cls));
                }
            }
            frag.appendChild(r);
        });
        host.appendChild(frag);

        function key(cls) {
            var k = document.createElement('div');
            k.className = 'key' + (cls ? ' ' + cls : '');
            return k;
        }
    }

    /* ==================================================================== */
    function growAll() {
        buildClouds();
        growGrass(document.getElementById('grass-mid'), {
            spacing: 18, hMin: 0.30, hMax: 0.85, wMin: 4, wMax: 11,
            lean: 20, swayMin: 5.5, swayMax: 9, tips: false
        });
        growGrass(document.getElementById('grass-near'), {
            spacing: 9, hMin: 0.52, hMax: 1.0, wMin: 7, wMax: 19,
            lean: 34, swayMin: 4, swayMax: 7.5, tips: true
        });
        growGrass(document.getElementById('grass-fore'), {
            spacing: 8, hMin: 0.45, hMax: 1.0, wMin: 9, wMax: 24,
            lean: 38, swayMin: 3.5, swayMax: 6.5, tips: false
        });
        growFlowers(document.getElementById('flowers'), { spacing: 78, rMin: 6, rMax: 12 });
        growBushes(document.getElementById('bushes'), { spacing: 230, rxMin: 30, rxMax: 80 });
    }

    /* ====================================================================
       Camera — one transform on the stage
       ==================================================================== */
    var body    = document.body;
    var machine = document.querySelector('.machine');
    var screenEl= document.getElementById('screen');
    var reality = document.getElementById('reality');
    var zoomInB = document.getElementById('zoom-in');
    var zoomOutB= document.getElementById('zoom-out');
    var zoomed  = false;
    var camTimer;

    function aimCamera() {
        if (!machine) return;
        // Layout coords inside .stage — unaffected by the stage's own transform
        var mx = machine.offsetLeft + machine.offsetWidth / 2;
        var my = machine.offsetTop + machine.offsetHeight / 2;
        body.style.setProperty('--cam-x', (window.innerWidth / 2 - mx) + 'px');
        body.style.setProperty('--cam-y', (window.innerHeight * 0.52 - my) + 'px');
    }

    /* While the camera is pulled back the desktop is far away and unreadable,
       so it is taken out of the tab order and made unclickable rather than
       left as a field of 4px targets. */
    function setReach(on) {
        [screenEl, reality].forEach(function (el) {
            if (!el) return;
            if (on) el.removeAttribute('inert');
            else el.setAttribute('inert', '');
        });
    }

    function zoom(to) {
        if (to === zoomed) return;
        aimCamera();
        zoomed = to;
        body.classList.toggle('zoomed', to);
        body.classList.add('camera-moving');
        if (zoomOutB) zoomOutB.hidden = !to;
        setReach(to);

        clearTimeout(camTimer);
        camTimer = setTimeout(function () {
            body.classList.remove('camera-moving');
        }, REDUCED ? 20 : 1200);

        // Send focus somewhere sensible for keyboard users
        if (to) {
            var first = document.querySelector('.dicon');
            if (first) setTimeout(function () { first.focus(); }, REDUCED ? 0 : 700);
        } else if (zoomInB) {
            zoomInB.focus();
        }
    }

    if (machine) {
        machine.addEventListener('click', function () { if (!zoomed) zoom(true); });
    }
    if (zoomInB)  zoomInB.addEventListener('click', function () { zoom(true); });
    if (zoomOutB) zoomOutB.addEventListener('click', function () { zoom(false); });

    // Escape steps back — but only once it isn't closing a window or a menu
    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape' || !zoomed) return;
        if (document.querySelector('.window')) return;
        if (document.querySelector('.menu-dropdown.open')) return;
        zoom(false);
    });

    /* ==================================================================== */
    growAll();
    sowSeeds();
    buildKeyboard();
    aimCamera();
    setReach(false);

    var resizeTimer;
    window.addEventListener('resize', function () {
        aimCamera();
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(growAll, 220);
    });

    window.HovyWorld = { zoom: zoom, isZoomed: function () { return zoomed; } };
})();
