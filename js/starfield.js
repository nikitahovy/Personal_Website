/* ========================================
   STARFIELD.JS — Interactive starfield with mouse gravity
   Stars repel from cursor, form constellations
   ======================================== */

(function () {
    const canvas = document.getElementById('starfield-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let width, height;
    let stars = [];
    let time = 0;
    let mouseX = width / 2;
    let mouseY = height / 2;
    let mouseInCanvas = false;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const STAR_COUNT = 350;
    const CONNECTION_DISTANCE = 140;
    const REPEL_RADIUS = 200;
    const REPEL_FORCE = 0.25;

    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }

    function createStar() {
        const isBright = Math.random() > 0.7;
        const isNebula = Math.random() > 0.98;
        return {
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 0.015,
            vy: (Math.random() - 0.5) * 0.015,
            baseSize: isBright ? Math.random() * 3 + 1.2 : Math.random() * 1.2 + 0.3,
            size: 0,
            twinkleSpeed: Math.random() * 0.006 + 0.002,
            twinkleOffset: Math.random() * Math.PI * 2,
            color: isBright
                ? ['255,255,255', '255,238,210', '224,200,140', '218,228,255'][Math.floor(Math.random() * 4)]
                : '255,255,255',
            bright: isBright,
            nebula: isNebula,
            nebulaHue: Math.random() * 14 + 38, // warm amber range
            nebulaAlpha: Math.random() * 0.12 + 0.04
        };
    }

    function init() {
        resize();
        stars = [];
        for (let i = 0; i < STAR_COUNT; i++) {
            stars.push(createStar());
        }
    }

    function update() {
        time++;
        for (const s of stars) {
            // Twinkle — subtle, gentle
            s.size = s.baseSize + Math.sin(time * s.twinkleSpeed + s.twinkleOffset) * (s.baseSize * 0.25);

            // Drift
            s.x += s.vx;
            s.y += s.vy;

            // Mouse repel
            if (mouseInCanvas) {
                const dx = s.x - mouseX;
                const dy = s.y - mouseY;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < REPEL_RADIUS && dist > 0) {
                    const force = (REPEL_RADIUS - dist) / REPEL_RADIUS * REPEL_FORCE;
                    s.vx += (dx / dist) * force;
                    s.vy += (dy / dist) * force;
                }
            }

            // Velocity damping
            s.vx *= 0.995;
            s.vy *= 0.995;

            // Wrap around
            if (s.x < -10) s.x = width + 10;
            if (s.x > width + 10) s.x = -10;
            if (s.y < -10) s.y = height + 10;
            if (s.y > height + 10) s.y = -10;
        }
    }

    function draw() {
        ctx.clearRect(0, 0, width, height);

        // Constellation lines
        for (let i = 0; i < stars.length; i++) {
            for (let j = i + 1; j < stars.length; j++) {
                const dx = stars[i].x - stars[j].x;
                const dy = stars[i].y - stars[j].y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < CONNECTION_DISTANCE) {
                    const alpha = (1 - dist / CONNECTION_DISTANCE) * 0.12;
                    ctx.beginPath();
                    ctx.moveTo(stars[i].x, stars[i].y);
                    ctx.lineTo(stars[j].x, stars[j].y);
                    // Warm starlight lines (no purple hue shift)
                    ctx.strokeStyle = `rgba(230, 200, 122, ${alpha})`;
                    ctx.lineWidth = 0.5;
                    ctx.stroke();
                }
            }
        }

        // Stars
        for (const s of stars) {
            const twinkle = Math.sin(time * s.twinkleSpeed + s.twinkleOffset);
            // Stars never dip below ~0.55 alpha — calm shimmer, no flashing
            const alpha = 0.7 + twinkle * 0.15;

            if (s.nebula) {
                // Draw nebula glow behind star
                const gradient = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.baseSize * 20);
                gradient.addColorStop(0, `hsla(${s.nebulaHue}, 70%, 60%, ${s.nebulaAlpha})`);
                gradient.addColorStop(1, `hsla(${s.nebulaHue}, 70%, 60%, 0)`);
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.baseSize * 20, 0, Math.PI * 2);
                ctx.fillStyle = gradient;
                ctx.fill();
            }

            ctx.save();
            ctx.beginPath();
            ctx.arc(s.x, s.y, Math.max(s.size, 0.3), 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${s.color}, ${alpha})`;
            if (s.bright) {
                ctx.shadowColor = `rgba(${s.color}, 0.5)`;
                ctx.shadowBlur = s.size * 6;
            }
            ctx.fill();
            ctx.restore();
        }

        // Mouse position indicator (subtle)
        if (mouseInCanvas) {
            const gradient = ctx.createRadialGradient(mouseX, mouseY, 0, mouseX, mouseY, REPEL_RADIUS);
            gradient.addColorStop(0, 'rgba(230, 200, 122, 0.03)');
            gradient.addColorStop(1, 'rgba(230, 200, 122, 0)');
            ctx.beginPath();
            ctx.arc(mouseX, mouseY, REPEL_RADIUS, 0, Math.PI * 2);
            ctx.fillStyle = gradient;
            ctx.fill();
        }
    }

    function animate() {
        update();
        draw();
        if (!reducedMotion) requestAnimationFrame(animate);
    }

    // Track mouse on window — the canvas has pointer-events: none
    window.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        mouseInCanvas = true;
    });

    document.addEventListener('mouseleave', () => {
        mouseInCanvas = false;
    });

    window.addEventListener('resize', () => {
        resize();
        if (reducedMotion) draw();
    });
    init();
    animate();
})();