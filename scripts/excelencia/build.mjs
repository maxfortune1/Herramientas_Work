// Genera public/excelencia/app.js y style.css a partir del código de «Herramientas Office» (pagina-mx/taller).
// Uso, desde checklist-ulog/:  node scripts/excelencia/build.mjs [ruta a pagina-mx/pagina-mx/taller]
// No editar a mano los archivos generados: los cambios propios van en nuevas.js (herramientas propias), sitio.js y sitio.css (esta carpeta).
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url)), repo = resolve(here, '../..');
const taller = resolve(process.argv[2] || resolve(repo, '../../pagina-mx/pagina-mx/taller'));
const src = (n) => n === 'hseq-base.js'
  // de tools-hseq.js solo las piezas comunes (acciones, plazos), sin sus herramientas: las usa el PEEPO
  ? read(resolve(taller, 'src', 'tools-hseq.js'), 'utf8').split('/* ---------- Identificar y controlar riesgos')[0]
  : read(resolve(taller, 'src', n), 'utf8');

// Solo lo que usan las herramientas de Excelencia Operacional y el reloj (los demás archivos traen herramientas que no van)
const FILES = ['pure', 'excel', 'work', 'opex', 'opex2', 'logis', 'core', 'tools-pdf', 'tools-text', 'tools-excel', 'tools-figures', 'tools-tables', 'tools-util', 'tools-work', 'tools-opex', 'tools-opex2', 'tools-opex3', 'tools-opex4', 'tools-logis', 'hseq-base', 'tools-causas', 'tools-pomodoro', 'tools-reloj'];

// Cambios puntuales al código original: cada texto debe aparecer una sola vez
const PATCH = {
  core: [
    ["const APP = 'Herramientas Office'", "const APP = 'Herramientas EO'"],
    // botón de tema del sitio (assets/theme.js lo dibuja y lo maneja)
    [/h\('button', \{ class: 'btn ico', type: 'button', 'aria-label': 'Cambiar entre tema claro y oscuro'[^\n]*?icon\('theme'\)\)/, "h('button', { class: 'thm', type: 'button' })"],
    // cada tarjeta lleva el ícono de su grupo (sitio.js)
    ["const card = (t) => h('div', { class: 'tool' }, h('a', { href: '#/' + t.id }, tile(t.cat),", "const card = (t) => h('div', { class: 'tool' }, h('a', { href: '#/' + t.id }, TILE(t),"],
    // el tema lo comparte con el resto del sitio (clave «tema» de assets/theme.js)
    [/const themePref = \{[\s\S]*?\n\};/, `const themePref = {
  get() { try { const v = localStorage.getItem('tema'); if (v === 'dark' || v === 'light') return v; } catch { /* sin acceso */ } return matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light'; },
  set(v) { try { localStorage.setItem('tema', v); } catch { /* sin acceso */ } },
};`],
    [/const theme = \(\) => \{[^\n]*\};/, "const theme = () => { const t = themePref.get(); document.documentElement.dataset.theme = t; document.documentElement.style.colorScheme = t; };"],
    // al final de cada herramienta: su grupo y las que siguen (sitio.js)
    ["try { t.mount(r); } catch (e) { r.append(h('p', { class: 'err' }, fail(e))); }", "try { t.mount(r); } catch (e) { r.append(h('p', { class: 'err' }, fail(e))); } AFTER(t, r);"],
    // menú lateral propio (sitio.js)
    [/\n  \$\('#side'\)\.append\([^\n]*\n/, "\n  $('#side').append(...SIDE(link));\n"],
  ],
  // WhatsApp y correo en toda figura (sitio.js); en las herramientas EO se comparte el mismo PDF del informe
  'tools-figures': [
    ["const figure = (name, { min = 320, out = 1000, extra = [] } = {}) => {", "const figure = (name, { min = 320, out = 1000, extra = [], share } = {}) => {"],
    ["toast('Imagen copiada'); }, '') : null, extra);", "toast('Imagen copiada'); }, '') : null, extra, SHARE(share || (async () => svgPdf(ok())), nm));"],
  ],
  'tools-opex': [
    ["fig = o.doc ? null : figure(file, { min: o.min || 320, out: o.out || 1000, extra: [xl, rep] });", "pdfMk = async () => { const r = ok(); if (o.doc) return htmlPdf(r.pdf, { s: 'le', m: 18, z: 10.5, num: true, ...o.page }); if (o.rep) { const d = await htmlPdf(r.pdf, { s: 'le', m: 16, z: 10.5, num: true, ...o.page }); if (r.svg) (await d.copyPages(await svgPdf(r.svg(o.out || 1000)), [0])).forEach(p => d.addPage(p)); return d; } return svgPdf(r.svg(o.out || 1000)); }, fig = o.doc ? null : figure(file, { min: o.min || 320, out: o.out || 1000, extra: [xl, rep], share: pdfMk });"],
    // documentos: compartir y, si parten en blanco, «Cargar ejemplo» (nuevas.js)
    ["o.doc ? [o.pdf === false ? null : job('Descargar PDF', async () => report(ok().pdf, file(), o.page || {})), xl] : null, btn('Empezar de nuevo', dr.reset))", "o.doc ? [o.pdf === false ? null : job('Descargar PDF', async () => report(ok().pdf, file(), o.page || {})), xl, o.pdf === false ? null : SHARE(pdfMk, file)] : null, EXAMPLE[id] && f ? btn('Cargar ejemplo', () => { fill(f, EXAMPLE[id]); run(); }) : null, btn('Empezar de nuevo', dr.reset))"],
  ],
  // el análisis PEEPO y el árbol de causas pasan a Excelencia Operacional
  'tools-causas': [["hq('peepo', ", "opx('peepo', "], ["hq('arbol-causas', ", "opx('arbol-causas', "]],
  'tools-reloj': [
    ["HOME && h('a', { href: HOME }, 'CV')", "h('a', { href: '/' }, 'Inicio')"],
    // estilo «Herramientas» (colores del sitio, claro u oscuro según el tema), el primero de la lista
    ["const LOOKS = { marino: 'Marino',", "const LOOKS = { sitio: 'Herramientas', marino: 'Marino',"],
    ["['cielo', 'papel'].includes(cfg.look)", "['cielo', 'papel', 'sitio'].includes(cfg.look)"],
    // en este sitio el reloj se llama «Pomodoro» (el modo que muestra la hora sigue siendo «Reloj»)
    ["tool('reloj', 'pomodoro', 'Reloj',", "tool('reloj', 'pomodoro', 'Pomodoro',"],
    ["[['r', 'Reloj'], ['g', 'Progreso']]", "[['r', 'Pomodoro'], ['g', 'Progreso']]"],
    ["h('span', { class: 'mark' }), h('span', null, 'Reloj'))", "h('span', { class: 'mark' }), h('span', null, 'Pomodoro'))"],
    ["h('h1', { class: 'rl-sr' }, 'Reloj')", "h('h1', { class: 'rl-sr' }, 'Pomodoro')"],
    ["'aria-label': 'Herramientas del reloj'", "'aria-label': 'Herramientas del pomodoro'"],
  ],
  'tools-pomodoro': [
    ["look: 'marino'", "look: 'sitio'"],
    ["value: ['Reloj', 'timer']", "value: ['Pomodoro', 'timer']"],
    ["doc.title = 'Reloj'", "doc.title = 'Pomodoro'"],
    ["title: 'Abrir el reloj'", "title: 'Abrir el pomodoro'"],
  ],
};
const patch = (name, s) => {
  for (const [a, b] of PATCH[name] || []) {
    const n = typeof a === 'string' ? s.split(a).length - 1 : (s.match(new RegExp(a.source, 'g')) || []).length;
    if (n !== 1) throw Error(`${name}: el texto a cambiar aparece ${n} veces: ${String(a).slice(0, 60)}`);
    s = s.replace(a, () => b);
  }
  return s;
};

// Colores del sitio en las figuras, el PDF y la ventana flotante del reloj (azul marino y azul de Herramientas de terreno)
const COLORS = { '#0b2a6f': '#0B2F4E', '#1e40af': '#005A93', '#1d4ed8': '#006BA8', '#2563eb': '#008AD8', '#0a1a40': '#0B2F4E' };
const recolor = (s) => s.replace(/#(0b2a6f|1e40af|1d4ed8|2563eb|0a1a40)\b/gi, (m) => COLORS[m.toLowerCase()]);
const app = `/* Generado por scripts/excelencia/build.mjs desde «Herramientas Office». No editar a mano. */\n`
  + recolor(FILES.map(n => patch(n, src(n + '.js'))).join('\n')) + '\n' + read(resolve(here, 'nuevas.js'), 'utf8') + '\n' + read(resolve(here, 'sitio.js'), 'utf8');
const pub = resolve(repo, 'public');
write(resolve(pub, 'excelencia/app.js'), app);
write(resolve(pub, 'excelencia/style.css'), `/* Generado por scripts/excelencia/build.mjs desde «Herramientas Office». No editar a mano. */\n`
  + recolor(src('style.css')) + '\n' + read(resolve(here, 'sitio.css'), 'utf8'));
for (const n of ['pdf-lib.min.js', 'fflate.js']) write(resolve(pub, 'vendor', n), read(resolve(taller, 'vendor', n), 'utf8').replace(/\/\/# sourceMappingURL=.*/g, ''));
console.log('excelencia: app.js', Math.round(app.length / 1024), 'KB');
