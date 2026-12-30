(function initConstellation() {
    const canvas = document.getElementById('bg-canvas-particles');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let particles = [];
    const mouse = { x: null, y: null };

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            if (p.x > canvas.width) p.x = Math.random() * canvas.width;
            if (p.y > canvas.height) p.y = Math.random() * canvas.height;
        }
        if (reducedMotion) drawFrame(false);
    }
    window.addEventListener('resize', resize);
    resize();

    if (!reducedMotion) {
        window.addEventListener('mousemove', (e) => {
            mouse.x = e.clientX;
            mouse.y = e.clientY;
        });
        window.addEventListener('mouseout', () => {
            mouse.x = null;
            mouse.y = null;
        });
    }

    const isMobile = window.innerWidth < 768;
    const count = isMobile ? 22 : 58;

    for (let i = 0; i < count; i++) {
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            vx: (Math.random() - 0.5) * 0.42,
            vy: (Math.random() - 0.5) * 0.42,
            r: Math.random() * 1.5 + 0.7
        });
    }

    function drawFrame(step) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            if (step) {
                p.x += p.vx;
                p.y += p.vy;
                if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
                if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
            }

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(148, 197, 238, 0.48)';
            ctx.fill();

            for (let j = i + 1; j < particles.length; j++) {
                const p2 = particles[j];
                const d = Math.hypot(p.x - p2.x, p.y - p2.y);
                if (d < 135) {
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.strokeStyle = `rgba(148, 197, 238, ${0.16 * (1 - d / 135)})`;
                    ctx.lineWidth = 0.9;
                    ctx.stroke();
                }
            }

            if (step && mouse.x !== null) {
                const md = Math.hypot(p.x - mouse.x, p.y - mouse.y);
                if (md < 185) {
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(mouse.x, mouse.y);
                    ctx.strokeStyle = `rgba(56, 189, 248, ${0.46 * (1 - md / 185)})`;
                    ctx.lineWidth = 1.25;
                    ctx.stroke();
                }
            }
        }
    }

    if (reducedMotion) {
        drawFrame(false);
        return;
    }

    function animate() {
        if (!document.hidden) drawFrame(true);
        requestAnimationFrame(animate);
    }
    animate();
})();
