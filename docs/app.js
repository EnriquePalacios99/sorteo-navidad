const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// quita tildes para que la busqueda funcione sin acentos (rango de marcas combinantes U+0300-U+036F)
const MARKS = new RegExp('[' + String.fromCharCode(0x300) + '-' + String.fromCharCode(0x36f) + ']', 'g');
const norm = (s) => s.normalize('NFD').replace(MARKS, '').toLowerCase();

let data, byId = {};
const flipped = new Set();

function confetti() {
  const em = ['🎉', '🎁', '⭐', '🎄', '✨', '🎊'];
  for (let i = 0; i < 26; i++) {
    const s = document.createElement('span');
    s.className = 'confetti'; s.textContent = em[i % em.length];
    s.style.left = Math.random() * 100 + 'vw';
    s.style.animationDuration = 2 + Math.random() * 2.5 + 's';
    s.style.animationDelay = Math.random() * 0.5 + 's';
    document.body.appendChild(s); setTimeout(() => s.remove(), 5500);
  }
}

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
}

/* ==== acceso: ver el amigo secreto ==== */
// Regla: cada cartilla se puede abrir MAX_VIEWS veces por mes en cada dispositivo (se pide confirmar "¿Eres tú?").
// El contador vuelve a cero al empezar cada mes. Es un control de buena fe en el navegador, no una seguridad real.
const MAX_VIEWS = 3;
const month = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}`; };
const viewsKey = (id) => `sorteo_views_${data.year}_${id}`;
function viewsUsed(id) {
  try { const v = JSON.parse(localStorage.getItem(viewsKey(id))); return v && v.m === month() ? v.n : 0; } catch { return 0; }
}
function addView(id) { try { localStorage.setItem(viewsKey(id), JSON.stringify({ m: month(), n: viewsUsed(id) + 1 })); } catch {} }
const viewsLeft = (id) => Math.max(0, MAX_VIEWS - viewsUsed(id));
const leftText = (n) => (n === 0 ? 'Esta fue tu última vista del mes.' : n === 1 ? 'Te queda 1 vista este mes.' : `Te quedan ${n} vistas este mes.`);
const sessionViewed = new Set(); // permite voltear/desvoltear sin gastar otra vista mientras no recargues la pagina
function can(id) { return viewsLeft(id) > 0 || sessionViewed.has(id); }
/* ==== fin acceso ==== */

const HUES = [352, 152, 212, 32, 282, 188, 44]; // un color por familia

function cardHtml(person, hue) {
  const friend = byId[data.assign[person.id]];
  const see = can(person.id);
  const badge = see ? '' : '🔒 hasta el próximo mes';
  return `
  <div class="flip ${flipped.has(person.id) ? 'flipped' : ''} ${see ? '' : 'locked'}" data-id="${person.id}" style="--h:${hue}">
    <div class="inner">
      <div class="face front">
        ${badge ? `<span class="lock">${badge}</span>` : ''}
        <div class="avatar">🎁</div>
        <div class="nm">${esc(person.name)}</div>
        <div class="hint">Toca para descubrir 🎁</div>
      </div>
      <div class="face back">
        ${see ? `<div class="lab">Te toca regalar a</div>
        <div class="friend-big"><div class="avatar">🎁</div><div class="friend">${esc(friend.name)}</div></div>` : '<div class="lab" style="margin-top:44px">🔒 Ya usaste tus 3 vistas de este mes</div>'}
        <div class="tap-back">Toca para volver</div>
      </div>
    </div>
  </div>`;
}

function updateStats() {
  $('statTotal').textContent = Object.keys(byId).length;
  $('statFams').textContent = data.families.length;
}

function render() {
  const q = norm($('search').value.trim());
  const cols = data.families.map((f, i) => {
    const people = f.people.filter((p) => !q || norm(p.name).includes(q) || norm(f.name).includes(q));
    const hue = HUES[i % HUES.length];
    return people.length
      ? `<section><h2 class="fam" style="--h:${hue}"><span>${esc(f.name)}</span><em>${people.length}</em></h2><div class="grid">${people.map((p) => cardHtml(p, hue)).join('')}</div></section>`
      : '';
  }).join('');
  $('board').innerHTML = cols ? `<div class="fams">${cols}</div>` : '<p class="none">No encontré ese nombre 🤔</p>';
  updateStats();
}

$('board').addEventListener('click', (e) => {
  const card = e.target.closest('.flip');
  if (!card) return;
  const id = card.dataset.id;
  if (!can(id)) { toast('🔒 Ya usaste tus 3 vistas de este mes. Podrás verla otra vez el próximo mes.'); return; }
  if (!sessionViewed.has(id) && !confirm(`¿Eres ${byId[id].name}?\n\nPuedes ver tu amigo secreto 3 veces al mes. ${leftText(viewsLeft(id))}`)) return;
  const on = card.classList.toggle('flipped');
  if (on) {
    flipped.add(id); confetti();
    if (!sessionViewed.has(id)) { addView(id); sessionViewed.add(id); toast(leftText(viewsLeft(id))); }
  }
  else flipped.delete(id);
});

$('search').addEventListener('input', render);

/* ---------- menu y secciones ---------- */
const ROUTES = ['sorteo', 'itinerario'];
function setMenu(open) { $('ddMenu').classList.toggle('hidden', !open); $('ddBtn').setAttribute('aria-expanded', String(open)); }
function route() {
  const r = location.hash.replace('#/', '');
  const name = ROUTES.includes(r) ? r : 'sorteo';
  ROUTES.forEach((n) => $('view-' + n).classList.toggle('hidden', n !== name));
  document.querySelectorAll('#ddMenu a').forEach((a) => a.classList.toggle('on', a.dataset.route === name));
  setMenu(false);
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
$('ddBtn').addEventListener('click', (e) => { e.stopPropagation(); setMenu($('ddMenu').classList.contains('hidden')); });
document.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', (e) => e.key === 'Escape' && setMenu(false));

async function loadItinerary() {
  try {
    const it = await (await fetch('itinerario.json', { cache: 'no-store' })).json();
    if (it.aviso) { $('itiAviso').textContent = '🧪 ' + it.aviso; $('itiAviso').classList.remove('hidden'); }
    $('timeline').innerHTML = it.days.map((d) => `
      <section class="day"><h2>${esc(d.label)}</h2><div class="tl">${d.items.map((e) => `
        <div class="ev"><span class="time">${esc(e.time)}</span><div class="t">${esc(e.title)}</div>
        ${e.place ? `<div class="p">📍 ${esc(e.place)}</div>` : ''}${e.note ? `<div class="n">${esc(e.note)}</div>` : ''}</div>`).join('')}
      </div></section>`).join('');
  } catch (e) { console.error(e); $('timeline').innerHTML = '<p class="none">No se pudo cargar el itinerario.</p>'; }
}

(async () => {
  const { current } = await (await fetch('sorteos/index.json', { cache: 'no-store' })).json();
  data = await (await fetch(`sorteos/${current}.json`, { cache: 'no-store' })).json();
  data.families.forEach((f) => f.people.forEach((p) => (byId[p.id] = p)));
  $('year').textContent = data.year;
  render();
  route();
  loadItinerary();
})();
