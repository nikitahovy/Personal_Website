/* ==========================================================================
   HOVY OS — boot.js
   CRT power-on + POST sequence. Once per session, skippable, and skipped
   entirely under prefers-reduced-motion.
   ========================================================================== */
(function () {
    'use strict';

    var boot     = document.getElementById('boot');
    var bootText = document.getElementById('boot-text');
    var body     = document.body;
    if (!boot || !bootText) { body.classList.remove('booting'); return; }

    var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var booted = false;
    try { booted = sessionStorage.getItem('hovyos_booted') === '1'; } catch (err) {}

    var LINES = [
        'Hovy OS 7.1',
        '',
        'Testing memory ............. 4096K OK',
        'Mounting Hovy HD ........... OK',
        'Loading extensions ......... OK',
        'Starting desktop ........... OK',
        '',
        'Welcome.'
    ];

    var timers = [];
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function clearTimers() { timers.forEach(clearTimeout); timers = []; }

    /* ---- Finish: reveal the desktop and open README -------------------- */
    var finished = false;
    function finish() {
        if (finished) return;
        finished = true;
        clearTimers();

        try { sessionStorage.setItem('hovyos_booted', '1'); } catch (err) {}

        document.removeEventListener('keydown', skip, true);
        boot.removeEventListener('click', skip);

        boot.hidden = true;
        body.classList.remove('booting');

        if (window.HovyOS) window.HovyOS.open('readme', null);
    }

    function skip(e) {
        if (e && e.type === 'keydown') {
            // Let people tab into the page rather than treating Tab as "skip"
            if (e.key === 'Tab' || e.key === 'Shift') return;
        }
        finish();
    }

    /* ---- Fast paths ---------------------------------------------------- */
    if (booted || REDUCED) {
        boot.hidden = true;
        body.classList.remove('booting');
        // Wait a frame so desktop.js has finished wiring up
        requestAnimationFrame(function () {
            if (window.HovyOS) window.HovyOS.open('readme', null);
        });
        finished = true;
        return;
    }

    /* ---- The sequence -------------------------------------------------- */
    document.addEventListener('keydown', skip, true);
    boot.addEventListener('click', skip);

    var i = 0;
    function nextLine() {
        if (finished) return;
        if (i >= LINES.length) {
            later(function () {
                if (finished) return;
                boot.classList.add('flash');       // screen flash
                later(finish, 110);
            }, 240);
            return;
        }
        bootText.textContent += LINES[i++] + '\n';
        later(nextLine, 165);
    }

    // Let the CRT power-on animation land before text starts
    later(nextLine, 420);
})();
