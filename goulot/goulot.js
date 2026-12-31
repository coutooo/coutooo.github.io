// The bottle that turns, the walls, and the waitlist. Nothing here follows anyone.
(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // --- Turning the bottle: 40 pictures from the app's own 3D model
    const turn = document.querySelector('.turn');
    if (turn) {
        const FRAMES = 40, W = 220, H = 981, canvas = turn.querySelector('canvas'), pen = canvas.getContext('2d');
        const hint = document.querySelector('.turn__hint'), sheet = new Image();
        let angle = 0, speed = 0, held = null, shown = -1, moving = 0;
        canvas.width = W; canvas.height = H;

        const show = () => {
            const frame = ((Math.round(angle / 360 * FRAMES) % FRAMES) + FRAMES) % FRAMES;
            if (frame === shown) return;
            shown = frame;
            pen.clearRect(0, 0, W, H);
            pen.drawImage(sheet, frame % 10 * W, Math.floor(frame / 10) * H, W, H, 0, 0, W, H);
            turn.classList.toggle('is-turning', frame !== 0);
            turn.setAttribute('aria-valuenow', Math.round(frame * 360 / FRAMES));
            turn.setAttribute('aria-valuetext', frame < 5 || frame > 35 ? 'The label faces you' : 'The label is turned away');
        };
        const glide = () => {
            angle += speed; speed *= .94; show();
            moving = Math.abs(speed) > .15 && held === null ? requestAnimationFrame(glide) : 0;
        };
        const known = () => hint && hint.classList.add('is-known');

        const ready = () => {
            turn.addEventListener('pointerdown', (e) => { held = e.clientX; speed = 0; turn.setPointerCapture(e.pointerId); });
            turn.addEventListener('pointermove', (e) => {
                if (held === null) return;
                speed = (held - e.clientX) * .7; held = e.clientX; angle += speed; show();
                if (Math.abs(speed) > 1) known();
            });
            const letGo = () => { if (held === null) return; held = null; if (!calm && !moving) moving = requestAnimationFrame(glide); };
            turn.addEventListener('pointerup', letGo); turn.addEventListener('pointercancel', letGo);
            turn.addEventListener('keydown', (e) => {
                const by = { ArrowLeft: 18, ArrowRight: -18, Home: -angle }[e.key];
                if (by === undefined) return;
                e.preventDefault(); angle += by; show(); known();
            });
            if (calm) return;
            // Once, on arrival: it comes round to face you, which says it can be turned.
            const from = -200, began = performance.now(), long = 1500;
            const arrive = (now) => {
                if (held !== null) return;
                const t = Math.min(1, (now - began) / long);
                angle = from * Math.pow(1 - t, 3); show();
                if (t < 1) requestAnimationFrame(arrive); else angle = 0;
            };
            requestAnimationFrame(arrive);
        };
        sheet.src = turn.dataset.sheet;
        sheet.decode().then(ready, () => hint && hint.remove());
    }

    // --- Choosing a wall
    const cellar = document.querySelector('.cellar');
    cellar?.querySelectorAll('.walls button').forEach((button, _, all) => button.addEventListener('click', () => {
        cellar.dataset.style = button.value;
        all.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    }));

    // --- Joining the waitlist
    const wrong = {
        email: 'That address does not look complete. Could you check it?',
        'slow-down': 'That was a lot of tries. Please wait a minute and press it again.',
        offline: 'We could not reach the list. Check your connection and press it again.',
        other: 'Something went wrong on our side. Please try again in a moment.',
    };
    document.querySelectorAll('form.join').forEach((form) => {
        const note = form.querySelector('.join__note'), field = form.elements.email, button = form.querySelector('.button'), usual = note.innerHTML;
        const complain = (what) => { note.dataset.kind = 'wrong'; note.textContent = wrong[what] ?? wrong.other; field.setAttribute('aria-invalid', 'true'); field.focus(); };
        form.noValidate = true;
        field.addEventListener('input', () => { if (note.dataset.kind) { delete note.dataset.kind; note.innerHTML = usual; field.removeAttribute('aria-invalid'); } });
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (form.classList.contains('is-busy')) return;
            if (!field.value.trim() || !field.checkValidity()) return complain('email');
            form.classList.add('is-busy'); button.textContent = 'Joining…';
            let error;
            try {
                const answer = await fetch(form.action, { method: 'POST', headers: { accept: 'application/json' }, body: new URLSearchParams(new FormData(form)) });
                if (!answer.ok) error = (await answer.json().catch(() => ({}))).error ?? 'other';
            } catch { error = 'offline'; }
            form.classList.remove('is-busy'); button.textContent = 'Join the waitlist';
            if (error) return complain(error);
            const said = document.createElement('p');
            said.className = 'joined'; said.tabIndex = -1; said.setAttribute('role', 'status');
            said.innerHTML = 'You are on the list.<small>We will write once, when goulot is out.</small>';
            said.style.minHeight = form.offsetHeight + 'px'; // so that nothing below moves
            form.replaceWith(said); said.focus({ preventScroll: true });
        });
    });
})();
