/* ========================================
   FLUORESCENT.JS — Individual letter flicker
   ======================================== */

(function () {
    const title = document.querySelector('.about-theme .page-title');
    if (!title) return;

    const text = title.textContent;
    const dataText = title.getAttribute('data-text');

    // Split into individual letter spans
    title.innerHTML = text.split('').map((char, i) => {
        if (char === ' ') return '<span class="fluo-letter">&nbsp;</span>';
        // Pick one of several flicker animations randomly
        const flickerClass = 'fluo-flicker-' + (Math.floor(Math.random() * 5) + 1);
        const delay = (Math.random() * 8).toFixed(2);
        return `<span class="fluo-letter ${flickerClass}" style="animation-delay: ${delay}s">${char}</span>`;
    }).join('');

    // Disable the glitch pseudo-elements since we replaced innerHTML
    title.removeAttribute('data-text');
    title.classList.remove('glitch');
})();
