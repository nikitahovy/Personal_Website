/* ========================================
   MAIN.JS — Shared animations & interactions
   ======================================== */

// Wait for DOM
document.addEventListener('DOMContentLoaded', () => {
    gsap.registerPlugin(ScrollTrigger);

    initNav();
    initCursor();
    initScrollReveals();
    initHeroAnimations();
    initMagneticButtons();
    initSplitText();
});

/* ========================================
   NAVIGATION
   ======================================== */
function initNav() {
    const toggle = document.querySelector('.nav-toggle');
    const links = document.querySelector('.nav-links');
    if (!toggle || !links) return;

    toggle.addEventListener('click', () => {
        toggle.classList.toggle('open');
        links.classList.toggle('open');
    });

    // Close on link click
    links.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', () => {
            toggle.classList.remove('open');
            links.classList.remove('open');
        });
    });
}

/* ========================================
   CUSTOM CURSOR
   ======================================== */
function initCursor() {
    const dot = document.querySelector('.cursor-dot');
    const outline = document.querySelector('.cursor-outline');
    if (!dot || !outline || window.matchMedia('(pointer: coarse)').matches) return;

    document.body.style.cursor = 'none';

    let mouseX = 0, mouseY = 0;
    let outlineX = 0, outlineY = 0;

    document.addEventListener('mousemove', e => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        dot.style.left = mouseX + 'px';
        dot.style.top = mouseY + 'px';
    });

    // Smooth follow for outline
    function animateOutline() {
        outlineX += (mouseX - outlineX) * 0.15;
        outlineY += (mouseY - outlineY) * 0.15;
        outline.style.left = outlineX + 'px';
        outline.style.top = outlineY + 'px';
        requestAnimationFrame(animateOutline);
    }
    animateOutline();

    // Hover effect on interactive elements
    const interactives = document.querySelectorAll('a, button, .magnetic, input, textarea');
    interactives.forEach(el => {
        el.addEventListener('mouseenter', () => {
            outline.classList.add('hovering');
            el.style.cursor = 'none';
        });
        el.addEventListener('mouseleave', () => {
            outline.classList.remove('hovering');
        });
    });
}

/* ========================================
   SCROLL REVEALS
   ======================================== */
function initScrollReveals() {
    const reveals = document.querySelectorAll('.reveal');
    if (!reveals.length) return;

    reveals.forEach((el, i) => {
        gsap.fromTo(el,
            { opacity: 0, y: 40 },
            {
                opacity: 1,
                y: 0,
                duration: 0.8,
                ease: 'power3.out',
                scrollTrigger: {
                    trigger: el,
                    start: 'top 85%',
                    toggleActions: 'play none none none'
                },
                delay: (i % 3) * 0.1 // stagger within view
            }
        );
    });
}

/* ========================================
   HERO ANIMATIONS
   ======================================== */
function initHeroAnimations() {
    const heroTitle = document.querySelector('.hero-title');
    const heroSubtitle = document.querySelector('.hero-subtitle');
    const heroCta = document.querySelector('.hero-cta');
    const scrollIndicator = document.querySelector('.scroll-indicator');

    if (!heroTitle) return;

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

    // Split title into letters
    const text = heroTitle.textContent;
    heroTitle.innerHTML = text.split('').map(
        char => char === ' '
            ? '<span class="hero-letter">&nbsp;</span>'
            : `<span class="hero-letter">${char}</span>`
    ).join('');

    const letters = heroTitle.querySelectorAll('.hero-letter');
    gsap.set(letters, { opacity: 0, y: 60, rotateX: -90 });

    // Starlight flicker — desynced per-letter shimmer (gold, subtle)
    letters.forEach((el) => {
        el.classList.add('star-flicker');
        el.style.setProperty('--flicker-duration', (2.8 + Math.random() * 2.4).toFixed(2) + 's');
        el.style.setProperty('--flicker-delay', (-Math.random() * 10).toFixed(2) + 's');
    });

    tl.to(letters, {
        opacity: 1,
        y: 0,
        rotateX: 0,
        duration: 0.8,
        stagger: 0.04,
        ease: 'back.out(1.7)'
    });

    if (heroSubtitle) {
        gsap.set(heroSubtitle, { opacity: 0, y: 20 });
        tl.to(heroSubtitle, { opacity: 1, y: 0, duration: 0.6 }, '-=0.3');
    }

    if (heroCta) {
        gsap.set(heroCta, { opacity: 0, y: 20 });
        tl.to(heroCta, { opacity: 1, y: 0, duration: 0.6 }, '-=0.2');
    }

    if (scrollIndicator) {
        gsap.set(scrollIndicator, { opacity: 0 });
        tl.to(scrollIndicator, { opacity: 1, duration: 0.6 }, '-=0.1');
    }
}

/* ========================================
   SPLIT TEXT (subtitle animation)
   ======================================== */
function initSplitText() {
    const elements = document.querySelectorAll('.split-text');
    // Already handled in hero, just a hook for future use
}

/* ========================================
   MAGNETIC BUTTONS
   ======================================== */
function initMagneticButtons() {
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const magnetics = document.querySelectorAll('.magnetic');

    magnetics.forEach(el => {
        // Cards get a very subtle effect, buttons get a stronger one
        const isCard = el.classList.contains('featured-card') || el.classList.contains('project-card') || el.classList.contains('skill-card');
        const strength = isCard ? 0.05 : 0.15;

        el.addEventListener('mousemove', e => {
            const rect = el.getBoundingClientRect();
            const x = e.clientX - rect.left - rect.width / 2;
            const y = e.clientY - rect.top - rect.height / 2;

            gsap.to(el, {
                x: x * strength,
                y: y * strength,
                duration: 0.4,
                ease: 'power2.out'
            });
        });

        el.addEventListener('mouseleave', () => {
            gsap.to(el, {
                x: 0,
                y: 0,
                duration: 0.6,
                ease: 'power2.out'
            });
        });
    });
}
