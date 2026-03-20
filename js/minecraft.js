/* ========================================
   MINECRAFT.JS — Falling blocks & gallery animations
   ======================================== */

document.addEventListener('DOMContentLoaded', () => {
    gsap.registerPlugin(ScrollTrigger);
    initMinecraftParticles();
    initGalleryAnimations();
});

/* ========================================
   FALLING BLOCK PARTICLES (square pixels)
   ======================================== */
function initMinecraftParticles() {
    const canvas = document.getElementById('mc-particles');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let width, height;
    const blocks = [];
    const blockColors = [
        '#5ece55', // grass green
        '#7ed957', // bright leaf
        '#ffe566', // gold/sunlight
        '#87CEEB', // diamond blue
        '#fff',    // cloud white
        '#f5f5dc', // sand
        '#3CB371', // emerald
        '#ff9966', // sunset orange
    ];

    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }

    function createBlock() {
        const size = Math.floor(Math.random() * 4 + 3) * 2; // pixel-perfect even sizes
        return {
            x: Math.random() * width,
            y: -size,
            size: size,
            speed: Math.random() * 0.6 + 0.2,
            color: blockColors[Math.floor(Math.random() * blockColors.length)],
            opacity: Math.random() * 0.4 + 0.1,
            wobble: Math.random() * 0.5,
            wobbleSpeed: Math.random() * 0.02 + 0.005,
            time: Math.random() * Math.PI * 2
        };
    }

    // Initialize blocks
    resize();
    for (let i = 0; i < 50; i++) {
        const block = createBlock();
        block.y = Math.random() * height;
        blocks.push(block);
    }

    function animate() {
        ctx.clearRect(0, 0, width, height);

        blocks.forEach((block, i) => {
            block.time += block.wobbleSpeed;
            block.y += block.speed;
            block.x += Math.sin(block.time) * block.wobble;

            ctx.globalAlpha = block.opacity;
            ctx.fillStyle = block.color;
            // Draw as a perfect square (pixelated block)
            ctx.fillRect(
                Math.floor(block.x),
                Math.floor(block.y),
                block.size,
                block.size
            );

            // Recycle when off screen
            if (block.y > height + block.size) {
                blocks[i] = createBlock();
            }
        });

        ctx.globalAlpha = 1;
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
                delay: (i % 3) * 0.12
            }
        );
    });
}
