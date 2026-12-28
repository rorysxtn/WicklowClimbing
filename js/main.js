import { drawProfile, drawSkyline, roadLength } from './profile.js?v=dev';
import { drawMap } from './map.js?v=dev';
import { photos } from './photos.js?v=dev';

const TOWNS = ['Anywhere', 'Dublin', 'Enniskerry', 'Roundwood', 'Laragh'];
const COLUMNS = [
  { key: 'name', label: 'Climb', value: (c) => c.name },
  { key: 'km', label: 'km', value: (c) => c.km },
  { key: 'avg', label: 'Avg %', value: (c) => c.avg },
  { key: 'climb', label: 'Gain m', value: (c) => c.climb },
  { key: 'top', label: 'Top m', value: (c) => c.top }
];
const EXAMPLE = 'wicklow-gap';

const $ = (id) => document.getElementById(id);
const small = matchMedia('(max-width: 1000px)');
const state = { town: 'Anywhere', sort: null, down: false };
let summits, roads;

const load = async (path) => {
  const response = await fetch(path, { cache: 'no-cache' }); // always check for newer data
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
};
const isOn = (road) => state.town === 'Anywhere' || road.near === state.town;
const shownPairs = (summit) => summit.pairs.filter((pair) => pair.some((id) => isOn(roads[id])));

function showPhotos() {
  if (photos.portrait) $('portrait').innerHTML = `<img src="${photos.portrait.src}" alt="${photos.portrait.alt}" width="144" height="144">`;
  $('photos').innerHTML = photos.row.map((p) => `<img src="${p.src}" alt="${p.alt}">`).join('');
}

function showList() {
  const climbs = summits.flatMap((s) => s.pairs.flat().map((id) => ({ id, top: s.top, ...roads[id] }))).filter(isOn);
  if (state.sort) {
    const { value } = COLUMNS.find((c) => c.key === state.sort);
    climbs.sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      const order = typeof x === 'string' ? x.localeCompare(y) : x - y;
      return state.down ? -order : order;
    });
  }
  const head = COLUMNS.map((c) => {
    const on = state.sort === c.key;
    return `<th scope="col" class="${c.key}"${on ? ` aria-sort="${state.down ? 'descending' : 'ascending'}"` : ''}><button type="button" data-sort="${c.key}">${c.label}<span aria-hidden="true">${on ? (state.down ? ' ↓' : ' ↑') : ''}</span></button></th>`;
  });
  const rows = climbs.map((c) => `<tr><th scope="row"><a href="#${c.id}">${c.name}</a></th><td>${c.km.toFixed(1)}</td><td>${c.avg.toFixed(1)}</td><td>${c.climb}</td><td class="top">${c.top}</td></tr>`);
  $('list').innerHTML = `<table><caption>Select a heading to sort, or a climb to see it.</caption><thead><tr>${head.join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

function showSkyline() {
  const shown = summits.filter((s) => shownPairs(s).length).map((s) => ({ ...s, pair: shownPairs(s)[0].map((id) => roads[id]) }));
  const box = $('skyline');
  const GAP = 10, LABEL = 64;
  // On wide screens, shrink the shared scale until every summit fits in one row.
  let km = 8.4;
  const width = () => shown.reduce((sum, s) => sum + Math.max(LABEL, roadLength(...s.pair) * km) + GAP, 0);
  if (box.clientWidth > 700) while (km > 5 && width() > box.clientWidth) km -= 0.1;
  box.innerHTML = shown.map((s) => {
    const w = Math.max(LABEL, roadLength(...s.pair) * km);
    return `<a href="#${s.id}" style="width:${w.toFixed(1)}px">${drawSkyline(s.pair[0], s.pair[1], km)}<span>${s.name}<br>${s.top} m</span></a>`;
  }).join('');
}

function showExample() {
  const [l, r] = summits.find((s) => s.id === EXAMPLE).pairs[0];
  const narrow = small.matches;
  $('example').innerHTML = narrow
    ? drawProfile(roads[r], null, { narrow, markers: true })
    : drawProfile(roads[l], roads[r], { markers: true });
  $('steps').innerHTML = [
    narrow ? 'Start at the arrow and climb to the right.' : 'Start at either arrow and climb towards the middle. Each side is a different road to the same summit.',
    'The number in a block is its average gradient in percent. Darker is steeper, and a minus means downhill.',
    'The numbers underneath count down the kilometres to the top.'
  ].map((t) => `<li>${t}</li>`).join('');
}

const caption = (id, arrow) => {
  const r = roads[id];
  const steepest = `steepest ${r.steepest.over} m at ${r.steepest.pct}%`;
  return `<div class="side" id="${id}"><h3>${arrow < 0 ? '<span aria-hidden="true">← </span>' : ''}${r.name}${arrow > 0 ? '<span aria-hidden="true"> →</span>' : ''}</h3><p>${r.via}</p><p>${r.km} km, ${r.climb} m of climbing, ${r.avg}% average, ${steepest}</p></div>`;
};

function showSummits() {
  $('summits').innerHTML = summits.map((summit, i) => {
    const pairs = shownPairs(summit);
    if (!pairs.length) return '';
    const views = pairs.map(([l, r]) => small.matches
      ? [l, r].filter(Boolean).map((id) => `<div class="view">${caption(id, 0)}${drawProfile(roads[id], null, { narrow: true })}</div>`).join('')
      : `<div class="view">${drawProfile(roads[l], roads[r])}<div class="sides">${caption(l, 1)}${r ? caption(r, -1) : ''}</div></div>`);
    return `<article class="summit" id="${summit.id}">
<header><h2>${i + 1}. ${summit.name}</h2><span>${summit.top} m</span></header>
<p>${summit.text}</p><div class="${small.matches ? 'stack' : ''}">${views.join('')}</div></article>`;
  }).join('');
}

function render() {
  $('map').innerHTML = drawMap(summits, roads, isOn);
  document.querySelectorAll('#filters button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.town === state.town));
  showList();
  showSkyline();
  showExample();
  showSummits();
}

async function start() {
  showPhotos();
  [summits, roads] = await Promise.all([load('data/summits.json'), load('data/roads.json')]);
  $('filters').innerHTML = TOWNS.map((t) => `<button type="button" data-town="${t}">${t}</button>`).join('');
  $('filters').addEventListener('click', (e) => {
    if (!e.target.dataset.town) return;
    state.town = e.target.dataset.town;
    render();
  });
  $('list').addEventListener('click', (e) => {
    const key = e.target.closest('[data-sort]')?.dataset.sort;
    if (!key) return;
    // First press puts the biggest number first, or names from A to Z.
    state.down = state.sort === key ? !state.down : key !== 'name';
    state.sort = key;
    showList();
    document.querySelector(`[data-sort="${key}"]`).focus();
  });
  // A greyed-out pin belongs to a hidden climb, so show everything before jumping to it.
  $('map').addEventListener('click', (e) => {
    if (!e.target.closest('.pin.off')) return;
    state.town = 'Anywhere';
    render();
  });
  small.addEventListener('change', render);
  addEventListener('resize', showSkyline);
  render();
  if (location.hash) $(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
}

start().catch((error) => {
  console.error(error);
  $('summits').innerHTML = '<p>The climbs could not be loaded. Please refresh the page.</p>';
});
