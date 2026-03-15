/* ========================================
   MATRIX.JS — Matrix rain for tech page
   ======================================== */

(function () {
    const canvas = document.getElementById('matrix-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let width, height;
    let columns;
    let drops = [];

    const FONT_SIZE = 13;
    const CHARS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789ABCDEF{}[]<>/\\|=+-*&^%$#@!';

    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
        columns = Math.floor(width / FONT_SIZE);
        drops = new Array(columns).fill(0).map(() => Math.random() * -50);
    }

    function draw() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.04)';
        ctx.fillRect(0, 0, width, height);

        ctx.font = FONT_SIZE + 'px monospace';

        for (let i = 0; i < drops.length; i++) {
            const char = CHARS[Math.floor(Math.random() * CHARS.length)];
            const x = i * FONT_SIZE;
            const y = drops[i] * FONT_SIZE;

            // Head of the stream is brighter
            const brightness = Math.random();
            if (brightness > 0.95) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
            } else if (brightness > 0.8) {
                ctx.fillStyle = 'rgba(0, 240, 255, 0.8)';
            } else {
                ctx.fillStyle = `rgba(0, 240, 255, ${Math.random() * 0.4 + 0.1})`;
            }

            ctx.fillText(char, x, y);

            if (y > height && Math.random() > 0.98) {
                drops[i] = 0;
            }
            drops[i] += 0.5 + Math.random() * 0.5;
        }
    }

    function animate() {
        draw();
        requestAnimationFrame(animate);
    }

    resize();
    window.addEventListener('resize', resize);
    animate();
})();
