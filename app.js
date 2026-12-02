const chapters = [...document.querySelectorAll('.chapter')];
const stories = [...document.querySelectorAll('[data-story]')];
const caseStudies = document.querySelector('.stories');
const nav = document.querySelector('.dock');
const motion = document.querySelector('.motion');
const drift = document.querySelector('.drift');
const camera = document.querySelector('.camera');
const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)');
const ids = chapters.map(chapter => chapter.id);
const aliases = {arena:'home', timeline:'experience', stack:'skills', about:'faq', faqs:'faq'};
let active, selected, version = 0, busy = false, paused = false;
let animations = [];

function motionEnabled() {
  let choice;
  try { choice = localStorage.getItem('portfolio-motion'); } catch {}
  return !prefersReduced.matches && choice !== 'off';
}
function setMotion() {
  const on = motionEnabled();
  document.body.dataset.motion = on ? 'on' : 'off';
  motion.textContent = on ? 'Motion on' : 'Motion off';
  motion.setAttribute('aria-pressed', String(on));
  motion.disabled = prefersReduced.matches;
  motion.title = prefersReduced.matches ? 'Reduced motion follows your device preference' : 'Toggle scene motion';
  drift.disabled = !on;
  if (!on) animations.forEach(animation => animation.finish());
  updateDrift();
}
function updateDrift() {
  const stopped = paused || !motionEnabled();
  document.querySelector('.cloud-grid').classList.toggle('paused', stopped);
  drift.textContent = stopped ? 'Drift paused' : 'Pause drift';
  drift.setAttribute('aria-pressed', String(stopped));
}
motion.onclick = () => {
  try { localStorage.setItem('portfolio-motion', motionEnabled() ? 'off' : 'on'); } catch {}
  setMotion();
};
drift.onclick = () => { paused = !paused; updateDrift(); };
prefersReduced.addEventListener('change', setMotion);

const basePath = new URL('.', document.querySelector('script[src$="app.js"]').src).pathname;
function pathFor(value) {
  return basePath + (value === 'home' ? '' : value);
}
function readRoute() {
  const raw = location.pathname.slice(basePath.length).replace(/^\/+|\/+$/g, '').toLowerCase();
  const [section, project] = raw.split('/');
  const page = aliases[section] || section;
  return {page: ids.includes(page) ? page : 'home', story: page === 'projects' && stories.find(s => s.dataset.story === project)};
}
function navigate(value, replace = false) {
  const target = pathFor(value);
  if (location.pathname === target && !location.hash) return;
  history[replace ? 'replaceState' : 'pushState'](null, '', target);
  route();
}

function animate(el, frames, duration, easing = 'ease-out') {
  const animation = el.animate(frames, {duration, easing, fill:'both'});
  animations.push(animation);
  return animation.finished.catch(() => {});
}
function clearAnimations() {
  animations.forEach(animation => animation.cancel());
  animations = [];
}
function show(page, story, focus) {
  const previousStory = selected;
  active = chapters.find(el => el.id === page);
  selected = story || null;
  document.body.dataset.page = page;
  chapters.forEach(el => { el.hidden = el !== active; el.inert = el === active && !!selected; });
  stories.forEach(el => { el.hidden = el !== selected; });
  caseStudies.hidden = !selected;
  nav.querySelectorAll('a').forEach(link => {
    if (link.dataset.page === page) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  if (selected) selected.scrollTop = 0;
  if (focus) {
    const target = selected?.querySelector('h2') || (page === 'projects' && previousStory && active.querySelector('[data-project="' + previousStory.dataset.story + '"]')) || active;
    target.focus({preventScroll:true});
  }
}
function cardTransform(panel, card) {
  const large = panel.getBoundingClientRect();
  const small = card.getBoundingClientRect();
  const dx = small.left + small.width / 2 - large.left - large.width / 2;
  const dy = small.top + small.height / 2 - large.top - large.height / 2;
  return `translate(${dx}px,${dy}px) scale(${small.width / large.width},${small.height / large.height})`;
}

// Stagger small blocks outward from the gate as the camera crosses its rim.
function gateDissolve() {
  const dust = document.querySelector('.portal-dust');
  if (!dust.childElementCount) {
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 12; col++) {
        const tile = document.createElement('i');
        tile.dataset.distance = Math.hypot((col - 8.3) / 12, (row - 2.5) / 6);
        dust.append(tile);
      }
    }
  }
  for (const tile of dust.children) {
    const delay = 310 + Number(tile.dataset.distance) * 230;
    animations.push(tile.animate([
      { opacity:0, transform:'scale(.1)' },
      { opacity:.55, transform:'scale(1)', offset:.55 },
      { opacity:0, transform:'scale(1.06)' },
    ], {duration:375, delay, easing:'ease-in-out'}));
  }
}

async function route() {
  const {page, story} = readRoute();
  const token = ++version;
  clearAnimations();
  const previous = active?.id;
  const first = !previous;
  const changed = previous !== page;
  const gate = previous === 'home' && page === 'skills';
  const reduced = !motionEnabled();
  busy = true;
  if (selected && !story && !changed && !reduced) {
    const card = active.querySelector('[data-project="' + selected.dataset.story + '"]');
    await animate(selected,[{opacity:1,transform:'none'},{opacity:0,transform:cardTransform(selected,card)}],240);
    if (token !== version) return;
  }
  if (!first && changed) {
    if (gate && !reduced) gateDissolve();
    if (gate && !reduced) animate(camera, [{transform:'scale(1)'},{transform:'translate(-17%,0) scale(5.5)'}],650,'cubic-bezier(.55,0,.75,.55)');
    await animate(active,[{opacity:1},{opacity:0}],reduced ? 80 : gate ? 540 : 230);
    if (token !== version) return;
  }
  if (changed) chapters.find(el => el.id === page).scrollTop = 0;
  show(page, story, !first);
  if (!first) {
    const target = selected || active;
    const climbs = page === 'experience' || (page === 'projects' && previous === 'experience');
    const arriving = climbs ? 'translateY(34px) scale(.985)' : 'translateY(10px)';
    const card = selected && active.querySelector('[data-project="' + selected.dataset.story + '"]');
    const entrance = card && !changed ? cardTransform(selected,card) : arriving;
    const frames = reduced ? [{opacity:.4},{opacity:1}] : [
      {opacity:0,transform:entrance},
      {opacity:1,transform:'none'}
    ];
    await animate(target,frames,reduced ? 100 : 420);
    if (token !== version) return;
  }
  clearAnimations();
  busy = false;
}
function step(direction) {
  if (busy || selected) return;
  const id = ids[ids.indexOf(active.id) + direction];
  if (id) navigate(id);
}
function canScroll(el, direction) {
  return direction > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 2 : el.scrollTop > 2;
}
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (selected && event.key === 'Escape') { navigate('projects'); return; }
  if (selected || !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(event.key)) return;
  if (event.key === ' ' && event.target.closest('button,summary,a,input,textarea')) return;
  const direction = ['ArrowLeft','ArrowUp'].includes(event.key) || (event.key === ' ' && event.shiftKey) ? -1 : 1;
  if (!['ArrowLeft','ArrowRight'].includes(event.key) && canScroll(active,direction)) return;
  event.preventDefault();
  if (!event.repeat) step(direction);
});
let wheelTime = 0, wheelUsed = false, distance = 0;
window.addEventListener('wheel', event => {
  if (event.ctrlKey || selected || !active || !event.deltaY) return;
  const now = performance.now();
  if (now - wheelTime > 170) { wheelUsed = false; distance = 0; }
  wheelTime = now;
  const direction = Math.sign(event.deltaY);
  if (canScroll(active,direction)) { wheelUsed = true; return; }
  if (wheelUsed || busy) return;
  distance += event.deltaY * (event.deltaMode === 1 ? 16 : 1);
  if (Math.abs(distance) > 42) { wheelUsed = true; step(direction); }
},{passive:true});
let touch;
document.addEventListener('touchstart', event => {
  if (event.touches.length !== 1 || selected || !active) { touch = null; return; }
  const point = event.touches[0];
  touch = {x:point.clientX,y:point.clientY,down:canScroll(active,1),up:canScroll(active,-1)};
},{passive:true});
document.addEventListener('touchend', event => {
  if (!touch) return;
  const point = event.changedTouches[0], dx = point.clientX-touch.x, dy = touch.y-point.clientY;
  if (Math.abs(dy)>65 && Math.abs(dy)>Math.abs(dx)*1.3 && !(dy>0 ? touch.down : touch.up)) step(Math.sign(dy));
  touch = null;
},{passive:true});
document.addEventListener('touchcancel', () => {touch = null;});
const cue = document.querySelector('.cursor-cue');
const entry = document.querySelector('.entry');
entry.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || !motionEnabled()) return;
  const bounds = entry.getBoundingClientRect();
  const plate = document.querySelector('.arena-art');
  plate.style.setProperty('--look-x', ((event.clientX / bounds.width - .5) * 7) + 'px');
  plate.style.setProperty('--look-y', ((event.clientY / bounds.height - .5) * 5) + 'px');
  cue.style.left = Math.min(event.clientX - bounds.left + 12, bounds.width - cue.offsetWidth - 8) + 'px';
  cue.style.top = Math.min(event.clientY - bounds.top + 12, bounds.height - 34) + 'px';
});
entry.addEventListener('pointerleave', () => cue.removeAttribute('style'));
// Translate older bookmarked fragments into their corresponding clean URLs.
if (location.hash) {
  const old = location.hash.slice(1).toLowerCase();
  const value = old.startsWith('project-') ? 'projects/' + old.slice(8) : old;
  const [section, project] = value.split('/');
  const page = aliases[section] || section;
  if (ids.includes(page)) history.replaceState(null, '', pathFor(page + (project ? '/' + project : '')));
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[data-route]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.hasAttribute('download')) return;
  event.preventDefault();
  navigate(link.dataset.route);
});
document.body.classList.add('enhanced');
window.addEventListener('popstate',route);
window.addEventListener('hashchange', () => {
  const old = location.hash.slice(1);
  if (!old) return;
  navigate(old.startsWith('project-') ? 'projects/' + old.slice(8) : (aliases[old] || old), true);
});
setMotion();
route();

const copyEmail = document.querySelector('.copy-email');
copyEmail.addEventListener('click', async () => {
  const status = document.querySelector('.copy-status');
  try {
    await navigator.clipboard.writeText(copyEmail.dataset.email);
    status.textContent = 'Email copied.';
  } catch {
    status.textContent = 'Could not copy. Email: ' + copyEmail.dataset.email;
  }
});
