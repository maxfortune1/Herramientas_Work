/* ===== Adaptación a herramientas-work: solo Excelencia Operacional y el pomodoro, con el pomodoro arriba ===== */
for (let i = TOOLS.length - 1; i >= 0; i--) { const t = TOOLS[i]; if (t.cat !== 'gestion' && t.id !== 'pomodoro') { TOOLS.splice(i, 1); byId.delete(t.id); } }
const GG = GROUPS.gestion.map(([n, ids]) => [n, ids.filter(i => byId.has(i))]);
{ const used = new Set(GG.flatMap(g => g[1])), rest = TOOLS.filter(t => t.cat === 'gestion' && !used.has(t.id)).map(t => t.id); if (rest.length) GG.push(['Otras', rest]); }
const OPEX = () => TOOLS.filter(t => t.cat === 'gestion');
/* Un ícono por grupo, en el menú y en cada tarjeta */
const GICON = ['search', 'flag', 'trend', 'truck', 'data', 'work', 'rot', 'social', 'tasks', 'util'];
const groupOf = (id) => GG.findIndex(g => g[1].includes(id));
const TILE = (t) => h('span', { class: 'tile' }, icon(GICON[groupOf(t.id)] || 'work'));

/* Portada: todas las herramientas por grupo, o un solo grupo */
const opexView = (r, only) => {
  const list = only == null ? GG : [GG[only]];
  r.append(h('p', { class: 'crumb' }, h('a', { href: '/' }, 'Herramientas de terreno'), ' / ', only == null ? 'Herramientas EO' : h('a', { href: '#/' }, 'Herramientas EO')),
    h('div', { class: 'head' }, h('span', { class: 'tile' }, icon(only == null ? 'work' : GICON[only])), h('div', null, h('h1', null, only == null ? 'Herramientas EO' : GG[only][0]), h('p', null, only == null ? `${OPEX().length} herramientas de Excelencia Operacional en ${GG.length} grupos. Lo que escribes queda guardado en este equipo.` : `${GG[only][1].length} herramientas`))));
  if (only == null) r.append(h('nav', { class: 'gnav', 'aria-label': 'Grupos' }, GG.map(([n, ids], i) => h('a', { href: '#/g/' + i }, n, h('small', null, ids.length)))));
  if (only == null) r.append(h('section', { class: 'sec dmaic' }, h('h2', null, 'Ruta de un proyecto de mejora (DMAIC)'), h('p', { class: 'mute' }, '¿No sabes por dónde empezar? Sigue las cinco fases y usa las herramientas de cada una.'),
    h('ol', null, DMAIC.map(([n, q, ids]) => h('li', null, h('b', null, n), h('span', null, q), h('div', null, ids.split(' ').filter(i => byId.has(i)).map(i => h('a', { href: '#/' + i }, byId.get(i).name))))))));
  for (const [n, ids] of list) r.append(h('section', { class: 'sec gp' }, h('h2', null, n), grid(ids.map(i => byId.get(i)))));
};
PAGES[''] = ['Inicio', (r) => opexView(r)];
GG.forEach((g, i) => { PAGES['g/' + i] = [g[0], (r) => opexView(r, i)]; });

PAGES.ajustes = ['Ajustes', (r) => {
  const f = fields([['t', 'Tema', 'select', themePref.get(), [['light', 'Claro'], ['dark', 'Oscuro']]]], v => { themePref.set(v.t); theme(); });
  r.append(h('div', { class: 'head' }, h('h1', null, 'Ajustes')), h('div', { class: 'col full' }, h('div', { class: 'panel' }, f.el),
    h('div', { class: 'panel col' }, h('p', null, 'En este navegador se guardan tus favoritos, las herramientas recientes, los borradores de cada herramienta (con las fotos de la auditoría) y el pomodoro: tareas, historial, ajustes e imagen de fondo. Nada sale del equipo.'), h('div', { class: 'row' }, btn('Borrar recientes', () => { store.set('recent', []); toast('Recientes borradas'); }), btn('Borrar todo lo guardado', () => { if (!confirm('¿Borrar favoritos, recientes, el pomodoro y todos los borradores, incluidas las fotos de la auditoría? No se puede deshacer.')) return; try { Object.keys(localStorage).filter(k => k.startsWith('taller.')).forEach(k => localStorage.removeItem(k)); } catch { /* sin acceso */ } idb('readwrite', o => o.clear()).catch(() => {}); pomo.wipe(); route(); toast('Listo, todo borrado'); }, 'bad'))),
    h('div', { class: 'panel' }, h('p', { class: 'small mute' }, 'Basado en Herramientas Office. Incluye @cantoo/pdf-lib (MIT), fflate (MIT) y las fuentes Inter y Outfit (SIL OFL 1.1).'))));
}];

/* WhatsApp y correo, como en las demás herramientas del sitio: se comparte el PDF; si el navegador no deja, se descarga y se abre WhatsApp o el correo */
const SHARE = (mk, nm) => {
  const go = async (how) => {
    const d = await mk(), name = P.safeName((typeof nm === 'function' ? nm() : nm) + '.pdf'), file = new File([await d.save()], name, { type: 'application/pdf' }), title = document.title.replace(/ · .*$/, '');
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share(how === 'w' ? { files: [file] } : { files: [file], title, text: title }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    download(file, name); const txt = `${title}: va el PDF adjunto.`;
    if (how === 'w') window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener'); else location.href = 'mailto:?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(txt);
    toast('PDF descargado: adjúntalo al mensaje');
  };
  return [job('WhatsApp', () => go('w'), 'wa'), job('Correo', () => go('m'), '')];
};
/* Al final de cada herramienta: su grupo arriba y las herramientas que siguen */
const AFTER = (t, r) => {
  if (t.cat !== 'gestion') return; const g = groupOf(t.id), eb = r.querySelector('.head .eyebrow a'); if (eb && g >= 0) { eb.href = '#/g/' + g; eb.textContent = GG[g][0]; }
  const ph = DMAIC.filter(d => d[2].split(' ').includes(t.id)).map(d => d[0]), rel = [...new Set([...(NEXT[t.id] || '').split(' '), ...(g >= 0 ? GG[g][1] : [])])].filter(i => i && i !== t.id && byId.has(i)).slice(0, 4).map(i => byId.get(i));
  if (rel.length) r.append(h('section', { class: 'sec gp next' }, h('h2', null, 'Siguiente paso'), ph.length ? h('p', { class: 'mute' }, `En un proyecto de mejora (DMAIC) se usa en la fase ${ph.join(' y ')}.`) : null, grid(rel)));
};

/* Menú lateral: el mismo panel flotante del inicio de Herramientas de terreno */
const SIDE = () => {
  const L = (href, ic, label, n) => h('a', { href: '#/' + href }, h('span', { class: 'si' }, icon(ic)), h('span', { class: 'lb' }, label), n != null && h('small', null, n));
  const hl = h('i', { class: 'hl', 'aria-hidden': 'true' });
  const nav = h('nav', { 'aria-label': 'Principal' }, hl, L('', 'home', 'Todas', OPEX().length), L('recientes', 'clock', 'Recientes'), L('favoritos', 'star', 'Favoritos'), L('pomodoro', 'timer', 'Pomodoro'),
    h('h2', null, h('span', { class: 'gd' }), 'Grupos'), GG.map(([n, ids], i) => L('g/' + i, GICON[i], n, ids.length)), h('h2', null, h('span', { class: 'gd' }), 'Preferencias'), L('ajustes', 'gear', 'Ajustes'));
  // brillo que sigue al puntero, como en el inicio
  const off = () => hl.classList.remove('on');
  nav.addEventListener('pointerover', (e) => { const a = e.target.closest('a'); if (!a || !nav.contains(a)) return; hl.style.transform = `translateY(${a.offsetTop}px)`; hl.style.height = a.offsetHeight + 'px'; hl.classList.add('on'); });
  nav.addEventListener('pointerleave', off); nav.addEventListener('scroll', off);
  return [
    h('a', { class: 'brand', href: '#/' }, h('span', { class: 'logo' }, icon('work')), h('span', null, h('b', null, 'Herramientas EO'), h('small', null, 'Excelencia Operacional'))),
    nav,
    h('div', { class: 'sfoot' }, h('a', { href: '/', class: 'back' }, icon('left'), 'Herramientas de terreno'), h('p', null, 'Lo que escribes queda en este equipo.')),
  ];
};
/* Dentro de una herramienta se marca su grupo en el menú */
const markGroup = () => {
  const id = decodeURIComponent(location.hash.replace(/^#\/?/, '')), g = GG.findIndex(x => x[1].includes(id)); if (g < 0) return;
  const a = $(`#side nav a[href="#/g/${g}"]`); if (a) a.setAttribute('aria-current', 'page');
};

/* ---------- Pomodoro arriba de todo ---------- */
const pbar = () => {
  const el = $('#pbar'), N = pomo.NAME, short = { w: 'Enfoque', s: 'Descanso', l: 'Descanso largo' };
  const name = h('b', { class: 'pb-n' }), sub = h('small', { class: 'pb-s' }), time = h('span', { class: 'pb-t', role: 'timer', 'aria-live': 'off' });
  const stages = h('div', { class: 'pb-ph', role: 'group', 'aria-label': 'Etapa' }, Object.keys(N).map(k => h('button', { type: 'button', 'data-k': k, title: N[k], onclick: () => { if (k !== pomo.st.ph) { pomo.pick(k); } } }, short[k])));
  const v = () => pomo.st.run ? pomo.st.m : 'p';
  const main = h('button', { type: 'button', class: 'pb-go', onclick: () => { if (pomo.ringing) return pomo.hush(); pomo.audio(); const m = v(); if (pomo.on(m)) pomo.stop(); else pomo.go(m); } });
  const skip = h('button', { type: 'button', class: 'pb-b', title: 'Saltar a la siguiente etapa', 'aria-label': 'Saltar a la siguiente etapa', onclick: () => pomo.skip() }, icon('skip'), h('span', null, 'Saltar'));
  const plus = h('button', { type: 'button', class: 'pb-b', title: 'Agregar 5 minutos', onclick: () => pomo.add(5, v()) }, '+5 min');
  const reset = h('button', { type: 'button', class: 'pb-b', title: 'Volver a empezar la etapa', 'aria-label': 'Volver a empezar la etapa', onclick: () => pomo.reset(v()) }, icon('rot'));
  const pip = 'documentPictureInPicture' in window && h('button', { type: 'button', class: 'pb-b', title: 'Pomodoro en una ventana flotante, encima de las demás', 'aria-label': 'Ventana flotante', onclick: () => pomo.popout() }, icon('mini'));
  const open = h('a', { class: 'pb-b', href: '#/pomodoro', title: 'Abrir el pomodoro completo: tareas, sonido, avisos y estilo' }, icon('full'), h('span', null, 'Pomodoro'));
  const bar = h('i', { class: 'pb-bar' });
  el.append(h('div', { class: 'pb-in' }, h('span', { class: 'pb-ic' }, icon('timer')), h('div', { class: 'pb-l' }, name, sub), time, stages, h('div', { class: 'pb-ac' }, main, skip, plus, reset, pip, open)), bar);
  let key = '';
  const paint = () => {
    const m = v(), st = pomo.st, p = m === 'p', run = pomo.on(m), g = pomo.gone(m), tot = m === 's' ? pomo.cfg.lim * 36e5 : st[m].total;
    const k = [pomo.clock(m), m, st.ph, st.n, run, pomo.ringing, g > 0, pomo.floating].join();
    bar.style.width = Math.min(100, g / tot * 100) + '%'; if (k === key) return; key = k;
    el.classList.toggle('rest', p && st.ph !== 'w'); el.classList.toggle('run', run); el.classList.toggle('ring', pomo.ringing);
    name.textContent = pomo.title(m);
    sub.textContent = p ? `Sesión ${Math.min(pomo.cfg.c, st.n + (st.ph === 'w' ? 1 : 0)) || 1} de ${pomo.cfg.c}` : run ? 'En marcha' : 'En pausa';
    time.textContent = pomo.clock(m);
    main.textContent = pomo.ringing ? 'Detener alarma' : run ? 'Pausar' : g > 0 ? 'Seguir' : 'Empezar';
    stages.hidden = !p; skip.hidden = !p; plus.hidden = m === 's'; reset.hidden = !(g > 0);
    stages.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === st.ph)));
    if (pip) pip.setAttribute('aria-pressed', String(pomo.floating));
  };
  pomo.subs.add(paint); paint();
};

start(); pomo.boot(); pbar(); markGroup(); addEventListener('hashchange', markGroup);
