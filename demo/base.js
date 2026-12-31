// Shared by every demo in /demo.
(() => {
  // <form data-wa="3519..." data-template="Olá! {a}.[ Estou em {b}.]">: text in [ ] is dropped while its field is empty.
  document.querySelectorAll('form[data-wa]').forEach(form => {
    const link = form.querySelector('[data-send]'), out = form.querySelector('[data-preview]');
    const update = () => {
      const data = new FormData(form), get = k => String(data.get(k) || '').trim();
      const text = form.dataset.template
        .replace(/\[([^\]]*)\]/g, (_, part) => [...part.matchAll(/\{(\w+)\}/g)].every(m => get(m[1])) ? part : '')
        .replace(/\{(\w+)\}/g, (_, k) => get(k));
      out.textContent = text;
      link.href = `https://wa.me/${form.dataset.wa}?text=${encodeURIComponent(text)}`;
    };
    form.addEventListener('input', update);
    form.addEventListener('submit', e => { e.preventDefault(); link.click(); });
    update();
  });

  // Lisbon time, whatever the visitor's clock says.
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', weekday: 'short', month: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map(p => [p.type, p.value]));
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  const now = +parts.hour * 60 + +parts.minute;
  window.lisbon = { day, now, month: +parts.month - 1 };

  // <p data-hours="|9:00-21:00|...">: seven slots, Sunday first; an empty slot means closed.
  const names = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const mins = t => { const [h, m] = t.split(':'); return h * 60 + +m; };
  document.querySelectorAll('[data-hours]').forEach(el => {
    const week = el.dataset.hours.split('|').map(s => s ? s.split('-') : null), today = week[day];
    if (today && now >= mins(today[0]) && now < mins(today[1])) { el.textContent = `Aberto agora, até às ${today[1]}`; return; }
    for (let i = 0; i < 8; i++) {
      const d = (day + i) % 7;
      if (!week[d] || (i === 0 && now >= mins(week[d][0]))) continue;
      el.textContent = `Fechado agora. Abre ${i === 0 ? 'hoje' : i === 1 ? 'amanhã' : names[d]} às ${week[d][0]}`;
      return;
    }
  });
})();
