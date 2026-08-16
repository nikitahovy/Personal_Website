/* ==========================================================================
   HOVY OS — desktop.js
   Window manager, desktop icons, menus, clock, taskbar. Vanilla, no deps.
   ========================================================================== */
(function () {
    'use strict';

    var desktop     = document.getElementById('desktop');
    var iconLayer   = document.getElementById('icon-layer');
    var taskbar     = document.getElementById('taskbar');
    var taskbarEmpty= document.getElementById('taskbar-empty');
    var sources     = document.getElementById('window-sources');
    var screenEl    = document.getElementById('screen');
    var reality     = document.getElementById('reality');
    if (!desktop || !iconLayer || !sources) return;

    var COARSE = window.matchMedia('(pointer: coarse)').matches;
    var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function isSheet() { return window.matchMedia('(max-width: 767px)').matches; }

    /* --- Window registry ------------------------------------------------ */
    var open = {};       // id -> state
    var zTop = 10;
    var cascade = 0;
    var focusedId = null;

    /* ====================================================================
       Window creation
       ==================================================================== */
    function openWindow(id, opener) {
        if (open[id]) { focusWindow(id); return open[id]; }

        var src = sources.querySelector('[data-src="' + id + '"]');
        if (!src) return null;

        var title     = src.getAttribute('data-title') || id;
        var link      = src.getAttribute('data-link');
        var linkLabel = src.getAttribute('data-link-label') || 'Open full page ->';
        var wide      = src.hasAttribute('data-wide');
        var isTerm    = src.hasAttribute('data-terminal');

        var win = document.createElement('section');
        win.className = 'window';
        win.setAttribute('role', 'dialog');
        win.setAttribute('aria-labelledby', 'wt-' + id);
        win.tabIndex = -1;
        if (wide) win.style.width = '512px';

        /* Title bar */
        var bar = document.createElement('div');
        bar.className = 'window-titlebar';

        var closeBtn = document.createElement('button');
        closeBtn.className = 'window-btn is-close';
        closeBtn.setAttribute('aria-label', 'Close ' + title);

        var titleEl = document.createElement('span');
        titleEl.className = 'window-title';
        titleEl.id = 'wt-' + id;
        titleEl.textContent = title;

        bar.appendChild(closeBtn);
        bar.appendChild(titleEl);

        if (!isSheet()) {
            var maxBtn = document.createElement('button');
            maxBtn.className = 'window-btn is-max';
            maxBtn.setAttribute('aria-label', 'Maximize ' + title);
            maxBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                toggleMax(id);
            });
            bar.appendChild(maxBtn);
        } else {
            var spacer = document.createElement('span');
            spacer.style.width = '32px';
            bar.appendChild(spacer);
        }

        /* Body */
        var body = document.createElement('div');
        body.className = 'window-body' + (isTerm ? ' is-terminal' : '');
        body.innerHTML = src.innerHTML;

        win.appendChild(bar);
        win.appendChild(body);

        /* Footer */
        if (link) {
            var footer = document.createElement('div');
            footer.className = 'window-footer';
            var go = document.createElement('a');
            go.className = 'os-btn';
            go.href = link;
            go.textContent = linkLabel;
            footer.appendChild(go);
            win.appendChild(footer);
        }

        desktop.appendChild(win);

        var state = {
            id: id, el: win, x: 0, y: 0, max: false, minimized: false,
            opener: opener || null, prev: null
        };
        open[id] = state;

        if (!isSheet()) placeCascade(state);

        closeBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            closeWindow(id);
        });

        win.addEventListener('pointerdown', function () { focusWindow(id); });
        win.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') { e.stopPropagation(); closeWindow(id); }
        });

        if (!isSheet()) makeDraggable(state, bar);

        addTaskbarItem(state, title);
        focusWindow(id);
        win.focus();

        if (isTerm) runTerminal(body);

        return state;
    }

    function placeCascade(state) {
        var pad = 18;
        var maxW = desktop.clientWidth;
        var maxH = desktop.clientHeight;
        var w = state.el.offsetWidth;
        var h = state.el.offsetHeight;

        // Start clear of both icon columns so nothing opens on top of an icon
        var originX = 194;
        var step = 20;
        var x = originX + (cascade * step);
        var y = 28 + (cascade * step);

        // Wrap the cascade before it runs off the desktop
        if (x + w > maxW - pad || y + h > maxH - pad) {
            cascade = 0;
            x = originX;
            y = 28;
        }
        cascade++;

        x = Math.max(pad, Math.min(x, maxW - w - pad));
        y = Math.max(pad, Math.min(y, maxH - h - pad));

        state.x = x;
        state.y = y;
        applyTransform(state);
    }

    function applyTransform(state) {
        state.el.style.transform = 'translate3d(' + state.x + 'px,' + state.y + 'px,0)';
    }

    function focusWindow(id) {
        var state = open[id];
        if (!state) return;
        if (state.minimized) {
            state.minimized = false;
            state.el.hidden = false;
        }
        Object.keys(open).forEach(function (k) {
            open[k].el.classList.toggle('focused', k === id);
        });
        state.el.style.zIndex = ++zTop;
        focusedId = id;
        syncTaskbar();
    }

    function closeWindow(id) {
        var state = open[id];
        if (!state) return;
        var opener = state.opener;
        state.el.remove();
        var item = taskbar.querySelector('[data-task="' + id + '"]');
        if (item) item.remove();
        delete open[id];
        if (focusedId === id) focusedId = null;

        // Hand focus back where it came from, or to the topmost window
        if (opener && document.contains(opener)) {
            opener.focus();
        } else {
            var ids = Object.keys(open);
            if (ids.length) focusWindow(ids[ids.length - 1]);
        }
        syncTaskbar();
    }

    function toggleMax(id) {
        var state = open[id];
        if (!state) return;
        if (state.escaped) return;   // out in the grass there is nothing to fill
        if (state.max) {
            state.el.classList.remove('maximized');
            if (state.prev) { state.x = state.prev.x; state.y = state.prev.y; }
            state.el.style.width = state.prev ? state.prev.w : '';
            applyTransform(state);
            state.max = false;
        } else {
            state.prev = { x: state.x, y: state.y, w: state.el.style.width };
            state.el.classList.add('maximized');
            state.x = 0; state.y = 0;
            state.el.style.width = '';
            applyTransform(state);
            state.max = true;
        }
        focusWindow(id);
    }

    /* ====================================================================
       Dragging — pointer events, transform only, title bar stays on screen
       ==================================================================== */
    function makeDraggable(state, handle) {
        var startX = 0, startY = 0, originX = 0, originY = 0, dragging = false;

        handle.addEventListener('pointerdown', function (e) {
            if (e.target.closest('.window-btn')) return;
            if (state.max) return;
            dragging = true;
            startX = e.clientX; startY = e.clientY;
            originX = state.x;  originY = state.y;
            state.el.classList.add('dragging');
            handle.setPointerCapture(e.pointerId);
            focusWindow(state.id);
            e.preventDefault();
        });

        /* Move the window between the CRT and the world without it jumping:
           preserve its on-screen position, then rebase the drag origin. */
        function reparent(state, toReality, e) {
            var before = state.el.getBoundingClientRect();
            var host = toReality ? reality : desktop;

            host.appendChild(state.el);
            state.el.classList.toggle('escaped', toReality);
            state.escaped = toReality;

            var hostRect = host.getBoundingClientRect();
            state.x = before.left - hostRect.left;
            state.y = before.top - hostRect.top;
            applyTransform(state);

            startX = e.clientX; startY = e.clientY;
            originX = state.x;  originY = state.y;

            if (toReality) {
                // Each escaped window sways on its own rhythm
                state.el.style.animationDuration = (6 + Math.random() * 4).toFixed(2) + 's';
                state.el.style.animationDelay = (-Math.random() * 5).toFixed(2) + 's';
            } else {
                state.el.style.animationDuration = '';
                state.el.style.animationDelay = '';
            }
        }

        handle.addEventListener('pointermove', function (e) {
            if (!dragging) return;

            // Escaping is a pointer gesture — no equivalent on a phone sheet
            if (reality && screenEl && !isSheet()) {
                var s = screenEl.getBoundingClientRect();
                var inGlass = e.clientX > s.left && e.clientX < s.right &&
                              e.clientY > s.top  && e.clientY < s.bottom;
                if (!inGlass && !state.escaped)      reparent(state, true, e);
                else if (inGlass && state.escaped)   reparent(state, false, e);
            }

            var w = state.el.offsetWidth;
            var h = state.el.offsetHeight;
            var host = state.escaped ? reality : desktop;
            var maxW = host.clientWidth;
            var maxH = host.clientHeight;

            var nx = originX + (e.clientX - startX);
            var ny = originY + (e.clientY - startY);

            // Keep at least 80px of title bar reachable, and never above the top
            nx = Math.max(80 - w, Math.min(nx, maxW - 80));
            ny = Math.max(0, Math.min(ny, maxH - 28));

            state.x = nx; state.y = ny;
            applyTransform(state);
        });

        function endDrag(e) {
            if (!dragging) return;
            dragging = false;
            state.el.classList.remove('dragging');
            if (handle.hasPointerCapture && handle.hasPointerCapture(e.pointerId)) {
                handle.releasePointerCapture(e.pointerId);
            }
        }
        handle.addEventListener('pointerup', endDrag);
        handle.addEventListener('pointercancel', endDrag);
    }

    /* ====================================================================
       Taskbar
       ==================================================================== */
    function addTaskbarItem(state, title) {
        var btn = document.createElement('button');
        btn.className = 'taskbar-item';
        btn.setAttribute('data-task', state.id);
        btn.textContent = title;
        btn.addEventListener('click', function () {
            if (focusedId === state.id && !state.minimized) {
                state.minimized = true;
                state.el.hidden = true;
                focusedId = null;
                state.el.classList.remove('focused');
                syncTaskbar();
            } else {
                focusWindow(state.id);
                state.el.focus();
            }
        });
        taskbar.appendChild(btn);
        syncTaskbar();
    }

    function syncTaskbar() {
        var items = taskbar.querySelectorAll('.taskbar-item');
        items.forEach(function (el) {
            el.classList.toggle('active', el.getAttribute('data-task') === focusedId);
        });
        if (taskbarEmpty) taskbarEmpty.hidden = items.length > 0;
    }

    /* ====================================================================
       Desktop icons
       ==================================================================== */
    var icons = Array.prototype.slice.call(iconLayer.querySelectorAll('.dicon'));

    icons.forEach(function (icon) {
        var id = icon.getAttribute('data-win');
        var moved = false;

        // Touch: a single tap opens. Pointer: click selects, double-click opens.
        icon.addEventListener('click', function () {
            if (moved) { moved = false; return; }
            selectIcon(icon);
            if (COARSE || isSheet()) openWindow(id, icon);
        });

        icon.addEventListener('dblclick', function () {
            if (!COARSE && !isSheet()) openWindow(id, icon);
        });

        icon.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
                e.preventDefault();
                selectIcon(icon);
                openWindow(id, icon);
            }
        });

        if (!COARSE) makeIconDraggable(icon, function () { moved = true; });
    });

    function selectIcon(icon) {
        icons.forEach(function (i) { i.classList.toggle('selected', i === icon); });
    }

    desktop.addEventListener('pointerdown', function (e) {
        if (e.target === desktop || e.target === iconLayer) {
            icons.forEach(function (i) { i.classList.remove('selected'); });
        }
    });

    function makeIconDraggable(icon, onMove) {
        var startX = 0, startY = 0, ox = 0, oy = 0, dragging = false, shifted = false;

        icon.addEventListener('pointerdown', function (e) {
            if (isSheet()) return;
            dragging = true; shifted = false;
            startX = e.clientX; startY = e.clientY;

            // Icons may be anchored by right/bottom — normalize to left/top once
            var r = icon.getBoundingClientRect();
            var lr = iconLayer.getBoundingClientRect();
            ox = r.left - lr.left;
            oy = r.top - lr.top;
            icon.style.left = ox + 'px';
            icon.style.top = oy + 'px';
            icon.style.right = 'auto';
            icon.style.bottom = 'auto';

            icon.setPointerCapture(e.pointerId);
        });

        icon.addEventListener('pointermove', function (e) {
            if (!dragging) return;
            var dx = e.clientX - startX;
            var dy = e.clientY - startY;
            if (!shifted && Math.abs(dx) + Math.abs(dy) < 5) return;
            shifted = true;

            var maxW = iconLayer.clientWidth - icon.offsetWidth;
            var maxH = iconLayer.clientHeight - icon.offsetHeight;
            icon.style.left = Math.max(0, Math.min(ox + dx, maxW)) + 'px';
            icon.style.top  = Math.max(0, Math.min(oy + dy, maxH)) + 'px';
        });

        function end(e) {
            if (!dragging) return;
            dragging = false;
            if (shifted && onMove) onMove();
            if (icon.hasPointerCapture && icon.hasPointerCapture(e.pointerId)) {
                icon.releasePointerCapture(e.pointerId);
            }
        }
        icon.addEventListener('pointerup', end);
        icon.addEventListener('pointercancel', end);
    }

    function cleanUpDesktop() {
        var colW = 88, rowH = 74, pad = 8;
        var perCol = Math.max(1, Math.floor((iconLayer.clientHeight - pad) / rowH));
        icons.forEach(function (icon, i) {
            var col = Math.floor(i / perCol);
            var row = i % perCol;
            icon.style.right = 'auto';
            icon.style.bottom = 'auto';
            icon.style.left = (pad + col * colW) + 'px';
            icon.style.top  = (6 + row * rowH) + 'px';
        });
    }

    /* ====================================================================
       Menus
       ==================================================================== */
    var menuPairs = [
        ['menu-nh', 'drop-nh'],
        ['menu-view', 'drop-view'],
        ['menu-special', 'drop-special']
    ];

    function closeMenus() {
        menuPairs.forEach(function (p) {
            document.getElementById(p[1]).classList.remove('open');
            document.getElementById(p[0]).setAttribute('aria-expanded', 'false');
        });
    }

    menuPairs.forEach(function (p) {
        var btn = document.getElementById(p[0]);
        var drop = document.getElementById(p[1]);
        if (!btn || !drop) return;

        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            var wasOpen = drop.classList.contains('open');
            closeMenus();
            if (!wasOpen) {
                drop.classList.add('open');
                btn.setAttribute('aria-expanded', 'true');
                // Dropdowns are positioned inside the screen, not the viewport
                var origin = screenEl ? screenEl.getBoundingClientRect().left : 0;
                drop.style.left = (btn.getBoundingClientRect().left - origin) + 'px';
            }
        });
    });

    document.addEventListener('click', function () { closeMenus(); });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeMenus();
    });

    /* Menu actions */
    document.addEventListener('click', function (e) {
        var opt = e.target.closest('[data-open], [data-action]');
        if (!opt) return;

        var openId = opt.getAttribute('data-open');
        if (openId) { closeMenus(); openWindow(openId, null); return; }

        var action = opt.getAttribute('data-action');
        if (!action) return;
        closeMenus();

        switch (action) {
            case 'toggle-crt':   toggleCRT(); break;
            case 'cleanup':      cleanUpDesktop(); break;
            case 'close-all':    Object.keys(open).forEach(closeWindow); cascade = 0; break;
            case 'empty-trash':  openWindow('alert-trash', null); break;
            case 'shutdown':     shutDown(); break;
            case 'restart':      restart(); break;
        }
    });

    /* ====================================================================
       CRT toggle — persisted
       ==================================================================== */
    var crtLabel = document.getElementById('crt-toggle-label');

    function paintCRTLabel() {
        if (crtLabel) {
            crtLabel.textContent = 'CRT effect: ' +
                (document.body.classList.contains('crt-off') ? 'Off' : 'On');
        }
    }

    function toggleCRT() {
        var off = document.body.classList.toggle('crt-off');
        try { localStorage.setItem('hovyos_crt', off ? 'off' : 'on'); } catch (err) {}
        paintCRTLabel();
    }

    try {
        if (localStorage.getItem('hovyos_crt') === 'off') document.body.classList.add('crt-off');
    } catch (err) {}
    paintCRTLabel();

    /* ====================================================================
       Clock
       ==================================================================== */
    var clock = document.getElementById('clock');
    function tick() {
        if (!clock) return;
        var d = new Date();
        var h = d.getHours();
        var m = d.getMinutes();
        var ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12; if (h === 0) h = 12;
        clock.textContent = h + ':' + (m < 10 ? '0' : '') + m + ' ' + ampm;
    }
    tick();
    setInterval(tick, 15000);

    /* ====================================================================
       Shut down / restart
       ==================================================================== */
    var shutdownEl = document.getElementById('shutdown');

    function shutDown() {
        Object.keys(open).forEach(closeWindow);
        if (shutdownEl) shutdownEl.hidden = false;
    }

    function restart() {
        if (shutdownEl) shutdownEl.hidden = true;
        Object.keys(open).forEach(closeWindow);
        cascade = 0;
        try { sessionStorage.removeItem('hovyos_booted'); } catch (err) {}
        window.location.reload();
    }

    /* ====================================================================
       Terminal
       ==================================================================== */
    var TERM_SCRIPT = [
        { p: '$ ', t: 'whoami' },
        { o: 'nikita — CS @ Purdue, Machine Intelligence + Math minor' },
        { p: '$ ', t: 'ls projects/' },
        { o: 'NeuralStat        SecondBrain      PolyFollow\nEdgeAgent         FridgeFitness    GameEngine\nAIFitnessCoach    TeamSync         ... 11 total' },
        { p: '$ ', t: 'cat contact.txt' },
        { o: 'nhovyadinov@gmail.com\ngithub.com/nikitahovy' },
        { p: '$ ', t: '' }
    ];

    function runTerminal(body) {
        var out = body.querySelector('#term-out') || body.querySelector('.term-line');
        if (!out) return;
        out.textContent = '';

        var cursor = document.createElement('span');
        cursor.className = 'term-cursor';

        if (REDUCED) {
            // No typing under reduced motion — render the whole session at once
            TERM_SCRIPT.forEach(function (step) {
                if (step.o) { out.appendChild(document.createTextNode(step.o + '\n')); return; }
                var pr = document.createElement('span');
                pr.className = 'term-prompt';
                pr.textContent = step.p;
                out.appendChild(pr);
                out.appendChild(document.createTextNode(step.t + '\n'));
            });
            out.appendChild(cursor);
            return;
        }

        // Stop the timer chain if the window is closed mid-session
        function alive() { return out.isConnected; }

        var i = 0;
        function nextStep() {
            if (!alive()) return;
            if (i >= TERM_SCRIPT.length) { out.appendChild(cursor); return; }
            var step = TERM_SCRIPT[i++];

            if (step.o) {
                out.appendChild(document.createTextNode(step.o + '\n'));
                setTimeout(nextStep, 240);
                return;
            }

            var pr = document.createElement('span');
            pr.className = 'term-prompt';
            pr.textContent = step.p;
            out.appendChild(pr);

            var typed = document.createTextNode('');
            out.appendChild(typed);
            out.appendChild(cursor);

            var c = 0;
            (function type() {
                if (!alive()) return;
                if (c >= step.t.length) {
                    out.appendChild(document.createTextNode('\n'));
                    setTimeout(nextStep, 220);
                    return;
                }
                typed.textContent += step.t.charAt(c++);
                setTimeout(type, 45);
            })();
        }
        setTimeout(nextStep, 260);
    }

    /* ====================================================================
       Keep windows on screen when the viewport shrinks
       ==================================================================== */
    var resizeTimer;
    window.addEventListener('resize', function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
            if (isSheet()) return;
            Object.keys(open).forEach(function (k) {
                var s = open[k];
                if (s.max) return;
                var host = s.escaped ? reality : desktop;
                s.x = Math.max(80 - s.el.offsetWidth, Math.min(s.x, host.clientWidth - 80));
                s.y = Math.max(0, Math.min(s.y, host.clientHeight - 28));
                applyTransform(s);
            });
        }, 150);
    });

    /* --- Exposed for boot.js -------------------------------------------- */
    window.HovyOS = {
        open: openWindow,
        closeAll: function () { Object.keys(open).forEach(closeWindow); }
    };
})();
