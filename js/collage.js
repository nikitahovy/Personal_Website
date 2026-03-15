/* ========================================
   COLLAGE.JS — 3D collage animations
   ======================================== */

document.addEventListener('DOMContentLoaded', () => {
    gsap.registerPlugin(ScrollTrigger);

    const items = document.querySelectorAll('.collage-item');
    if (!items.length) return;

    initCollageEntrance(items);
    initCollageParallax(items);
});

/* ========================================
   ENTRANCE ANIMATION
   ======================================== */
function initCollageEntrance(items) {
    items.forEach((item, i) => {
        const direction = i % 2 === 0 ? -1 : 1;
        const rotation = (Math.random() - 0.5) * 15;

        gsap.fromTo(item,
            {
                opacity: 0,
                y: 100,
                x: direction * 80,
                rotation: rotation,
                scale: 0.8
            },
            {
                opacity: 1,
                y: 0,
                x: 0,
                rotation: parseFloat(getComputedStyle(item).getPropertyValue('--rotate')) || 0,
                scale: 1,
                duration: 1,
                ease: 'power3.out',
                scrollTrigger: {
                    trigger: item,
                    start: 'top 90%',
                    toggleActions: 'play none none none'
                },
                delay: (i % 3) * 0.15
            }
        );
    });
}

/* ========================================
   PARALLAX ON SCROLL
   ======================================== */
function initCollageParallax(items) {
    // Skip parallax on mobile
    if (window.innerWidth < 768) return;

    items.forEach(item => {
        const speed = parseFloat(item.dataset.speed) || 0.3;
        const direction = Math.random() > 0.5 ? 1 : -1;

        gsap.to(item, {
            y: direction * speed * 200,
            ease: 'none',
            scrollTrigger: {
                trigger: item,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 1
            }
        });
    });
}
