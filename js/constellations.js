/* ========================================
   CONSTELLATIONS.JS — Starfield with connected lines
   ======================================== */

(function () {
    const canvas = document.getElementById('constellation-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let width, height;
    let stars = [];
    let time = 0;

    const STAR_COUNT = 280;
    const CONNECTION_DISTANCE = 160;

    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }

    function createStar() {
        const isBright = Math.random() > 0.6;
        return {
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 0.12,
            vy: (Math.random() - 0.5) * 0.12,
            baseSize: isBright ? Math.random() * 3.5 + 1.5 : Math.random() * 1.5 + 0.5,
            size: 0,
            twinkleSpeed: Math.random() * 0.015 + 0.005,
            twinkleOffset: Math.random() * Math.PI * 2,
            // Color: mix of white, purple, blue
            color: isBright
                ? ['167,139,250', '140,120,255', '100,149,237', '200,180,255', '255,255,255'][Math.floor(Math.random() * 5)]
                : '255,255,255',
            bright: isBright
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
            s.size = s.baseSize + Math.sin(time * s.twinkleSpeed + s.twinkleOffset) * (s.baseSize * 0.4);
            s.x += s.vx;
            s.y += s.vy;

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
                    const alpha = (1 - dist / CONNECTION_DISTANCE) * 0.2;
                    ctx.beginPath();
                    ctx.moveTo(stars[i].x, stars[i].y);
                    ctx.lineTo(stars[j].x, stars[j].y);
                    ctx.strokeStyle = `rgba(167, 139, 250, ${alpha})`;
                    ctx.lineWidth = 0.6;
                    ctx.stroke();
                }
            }
        }

        // Stars
        for (const s of stars) {
            const alpha = 0.4 + Math.sin(time * s.twinkleSpeed + s.twinkleOffset) * 0.3 + 0.3;
            ctx.save();
            ctx.beginPath();
            ctx.arc(s.x, s.y, Math.max(s.size, 0.2), 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${s.color}, ${alpha})`;
            if (s.bright) {
                ctx.shadowColor = `rgba(${s.color}, 0.6)`;
                ctx.shadowBlur = s.size * 8;
            }
            ctx.fill();
            ctx.restore();
        }
    }

    function animate() {
        update();
        draw();
        requestAnimationFrame(animate);
    }

    window.addEventListener('resize', resize);
    init();
    animate();
})();
