/* ========================================
   PARTICLES.JS — Hero particle background
   ======================================== */

(function () {
    const canvas = document.getElementById('particle-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let width, height;
    let particles = [];
    let mouseX = -1000, mouseY = -1000;
    let animationId;
    let time = 0;

    const PARTICLE_COUNT = 200;
    const CONNECTION_DISTANCE = 180;
    const MOUSE_RADIUS = 200;

    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }

    function createParticle() {
        return {
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 0.5,
            vy: (Math.random() - 0.5) * 0.5,
            baseSize: Math.random() * 2.5 + 0.5,
            size: 0,
            alpha: Math.random() * 0.5 + 0.1,
            pulseOffset: Math.random() * Math.PI * 2,
            pulseSpeed: Math.random() * 0.02 + 0.01
        };
    }

    function init() {
        resize();
        particles = [];
        for (let i = 0; i < PARTICLE_COUNT; i++) {
            particles.push(createParticle());
        }
    }

    function drawParticle(p) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 240, 255, ${p.alpha})`;
        ctx.shadowColor = 'rgba(0, 240, 255, 0.6)';
        ctx.shadowBlur = p.size * 4;
        ctx.fill();
        ctx.restore();
    }

    function drawConnection(p1, p2, dist) {
        const alpha = (1 - dist / CONNECTION_DISTANCE) * 0.15;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = `rgba(0, 240, 255, ${alpha})`;
        ctx.lineWidth = 0.5;
        ctx.stroke();
    }

    function update() {
        time++;
        for (const p of particles) {
            // Pulsing size
            p.size = p.baseSize + Math.sin(time * p.pulseSpeed + p.pulseOffset) * 0.5;
            // Pulsing alpha
            p.alpha = (Math.sin(time * p.pulseSpeed * 0.5 + p.pulseOffset) * 0.15 + 0.35) * (p.baseSize / 3);

            p.x += p.vx;
            p.y += p.vy;

            // Mouse repulsion
            const dx = p.x - mouseX;
            const dy = p.y - mouseY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < MOUSE_RADIUS) {
                const force = (MOUSE_RADIUS - dist) / MOUSE_RADIUS;
                p.vx += (dx / dist) * force * 0.2;
                p.vy += (dy / dist) * force * 0.2;
            }

            // Damping
            p.vx *= 0.99;
            p.vy *= 0.99;

            // Wrap
            if (p.x < 0) p.x = width;
            if (p.x > width) p.x = 0;
            if (p.y < 0) p.y = height;
            if (p.y > height) p.y = 0;
        }
    }

    function draw() {
        ctx.clearRect(0, 0, width, height);

        // Connections
        for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < particles.length; j++) {
                const dx = particles[i].x - particles[j].x;
                const dy = particles[i].y - particles[j].y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < CONNECTION_DISTANCE) {
                    drawConnection(particles[i], particles[j], dist);
                }
            }
        }

        // Particles
        for (const p of particles) {
            drawParticle(p);
        }
    }

    function animate() {
        update();
        draw();
        animationId = requestAnimationFrame(animate);
    }

    // Events
    window.addEventListener('resize', resize);
    document.addEventListener('mousemove', e => {
        mouseX = e.clientX;
        mouseY = e.clientY;
    });

    // Start
    init();
    animate();
})();
