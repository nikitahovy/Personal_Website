/* ========================================
   MINECRAFT.JS — Fireflies, trails & gallery animations
   ======================================== */

document.addEventListener('DOMContentLoaded', () => {
    gsap.registerPlugin(ScrollTrigger);
    initFireflies();
    initGalleryAnimations();
});

/* ========================================
   FIREFLY PARTICLE SYSTEM
   Glowing orbs that drift, pulse, and
   connect with faint luminous threads
   ======================================== */
function initFireflies() {
    const canvas = document.getElementById('mc-particles');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let width, height, mouse = { x: -1000, y: -1000 };
    const fireflies = [];
    const FIREFLY_COUNT = 60;
    const CONNECT_DIST = 180;

    const palette = [
        { r: 167, g: 139, b: 250 },  // purple
        { r: 103, g: 232, b: 249 },  // cyan
        { r: 251, g: 191, b: 36 },   // amber
        { r: 244, g: 114, b: 182 },  // pink
        { r: 52, g: 211, b: 153 },   // emerald
        { r: 96, g: 165, b: 250 },   // blue
    ];

    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }

    function createFirefly(randomY) {
        const color = palette[Math.floor(Math.random() * palette.length)];
        return {
            x: Math.random() * width,
            y: randomY ? Math.random() * height : -20,
            vx: (Math.random() - 0.5) * 0.6,
            vy: (Math.random() - 0.5) * 0.4,
            baseRadius: Math.random() * 3 + 1.5,
            radius: 0,
            color: color,
            phase: Math.random() * Math.PI * 2,
            pulseSpeed: Math.random() * 0.03 + 0.01,
            trail: [],
            trailMax: Math.floor(Math.random() * 12 + 8),
            drift: Math.random() * 0.002 + 0.001,
            driftAngle: Math.random() * Math.PI * 2,
        };
    }

    resize();
    for (let i = 0; i < FIREFLY_COUNT; i++) {
        fireflies.push(createFirefly(true));
    }

    canvas.parentElement.addEventListener('mousemove', e => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
    });

    function animate() {
        ctx.clearRect(0, 0, width, height);

        // Update & draw connections first (behind fireflies)
        for (let i = 0; i < fireflies.length; i++) {
            for (let j = i + 1; j < fireflies.length; j++) {
                const dx = fireflies[i].x - fireflies[j].x;
                const dy = fireflies[i].y - fireflies[j].y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < CONNECT_DIST) {
                    const alpha = (1 - dist / CONNECT_DIST) * 0.12;
                    const ci = fireflies[i].color;
                    const cj = fireflies[j].color;
                    const gradient = ctx.createLinearGradient(
                        fireflies[i].x, fireflies[i].y,
                        fireflies[j].x, fireflies[j].y
                    );
                    gradient.addColorStop(0, `rgba(${ci.r},${ci.g},${ci.b},${alpha})`);
                    gradient.addColorStop(1, `rgba(${cj.r},${cj.g},${cj.b},${alpha})`);
                    ctx.beginPath();
                    ctx.moveTo(fireflies[i].x, fireflies[i].y);
                    ctx.lineTo(fireflies[j].x, fireflies[j].y);
                    ctx.strokeStyle = gradient;
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }
            }
        }

        // Update & draw each firefly
        fireflies.forEach(f => {
            // Organic drift
            f.driftAngle += f.drift;
            f.vx += Math.cos(f.driftAngle) * 0.01;
            f.vy += Math.sin(f.driftAngle) * 0.01;

            // Mouse repulsion
            const mdx = f.x - mouse.x;
            const mdy = f.y - mouse.y;
            const mDist = Math.sqrt(mdx * mdx + mdy * mdy);
            if (mDist < 150) {
                const force = (150 - mDist) / 150 * 0.3;
                f.vx += (mdx / mDist) * force;
                f.vy += (mdy / mDist) * force;
            }

            // Damping
            f.vx *= 0.98;
            f.vy *= 0.98;

            f.x += f.vx;
            f.y += f.vy;

            // Wrap edges
            if (f.x < -50) f.x = width + 50;
            if (f.x > width + 50) f.x = -50;
            if (f.y < -50) f.y = height + 50;
            if (f.y > height + 50) f.y = -50;

            // Pulse
            f.phase += f.pulseSpeed;
            f.radius = f.baseRadius * (0.7 + 0.3 * Math.sin(f.phase));

            // Trail
            f.trail.push({ x: f.x, y: f.y, r: f.radius });
            if (f.trail.length > f.trailMax) f.trail.shift();

            // Draw trail
            f.trail.forEach((t, idx) => {
                const progress = idx / f.trail.length;
                const alpha = progress * 0.2;
                const r = t.r * progress * 0.6;
                ctx.beginPath();
                ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(${f.color.r},${f.color.g},${f.color.b},${alpha})`;
                ctx.fill();
            });

            // Draw glow
            const glowGrad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius * 8);
            glowGrad.addColorStop(0, `rgba(${f.color.r},${f.color.g},${f.color.b},0.15)`);
            glowGrad.addColorStop(1, `rgba(${f.color.r},${f.color.g},${f.color.b},0)`);
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.radius * 8, 0, Math.PI * 2);
            ctx.fillStyle = glowGrad;
            ctx.fill();

            // Draw core
            const coreGrad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
            coreGrad.addColorStop(0, `rgba(255,255,255,0.9)`);
            coreGrad.addColorStop(0.4, `rgba(${f.color.r},${f.color.g},${f.color.b},0.8)`);
            coreGrad.addColorStop(1, `rgba(${f.color.r},${f.color.g},${f.color.b},0)`);
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
            ctx.fillStyle = coreGrad;
            ctx.fill();
        });

        requestAnimationFrame(animate);
    }

    window.addEventListener('resize', resize);
    animate();
}

/* ========================================
   GALLERY — GSAP entrance animations
   ======================================== */
function initGalleryAnimations() {
    const items = document.querySelectorAll('.mc-item-frame');
    if (!items.length) return;

    items.forEach((item, i) => {
        gsap.fromTo(item,
            {
                opacity: 0,
                scale: 0.6,
                y: 40
            },
            {
                opacity: 1,
                scale: 1,
                y: 0,
                duration: 0.5,
                ease: 'back.out(1.4)',
                scrollTrigger: {
                    trigger: item,
                    start: 'top 88%',
                    toggleActions: 'play none none none'
                },
                delay: (i % 2) * 0.15
            }
        );
    });
}
