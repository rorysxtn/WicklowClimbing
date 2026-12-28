import { drawProfile } from './profile.js';
import { drawMap } from './map.js';
import { photos } from './photos.js';

const TOWNS = ['Anywhere', 'Dublin', 'Enniskerry', 'Roundwood', 'Laragh'];
const $ = (id) => document.getElementById(id);
const load = async (path) => {
  const response = await fetch(path, { cache: 'no-cache' }); // always check for newer data
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
};

const side = (road) => road
  ? `<div><strong>${road.name}</strong><span>${road.via}</span><span>${road.km} km, ${road.climb} m of climbing, ${road.avg}% average, steepest ${road.steepest.over} m at ${road.steepest.pct}%</span></div>`
  : '';

function showPhotos() {
  if (photos.portrait) $('portrait').innerHTML = `<img src="${photos.portrait.src}" alt="${photos.portrait.alt}" width="144" height="144">`;
  if (photos.columns.length === 2) {
    $('columns').classList.add('has-photos');
    $('map').insertAdjacentHTML('afterend', photos.columns.map((p) => `<img class="photo" src="${p.src}" alt="${p.alt}">`).join(''));
  }
}

function render(summits, roads, town) {
  const isOn = (road) => town === 'Anywhere' || road.near === town;
  $('map').innerHTML = drawMap(summits, roads, isOn);

  $('summits').innerHTML = summits.map((summit, i) => {
    const pairs = summit.pairs.filter((pair) => pair.some((id) => isOn(roads[id])));
    if (!pairs.length) return '';
    const views = pairs.map(([l, r]) => `<div class="view">
<div class="scroll" tabindex="0" role="group" aria-label="Profile, scrolls sideways on small screens">${drawProfile(roads[l], roads[r])}</div>
<div class="sides">${side(roads[l])}${side(roads[r])}</div></div>`);
    return `<article class="summit" id="${summit.id}">
<header><h2>${i + 1}. ${summit.name}</h2>${summit.top ? `<span>${summit.top} m</span>` : ''}</header>
<p>${summit.text}</p>${views.join('')}</article>`;
  }).join('');

  document.querySelectorAll('#filters button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.town === town));
}

async function start() {
  showPhotos();
  const [summits, roads] = await Promise.all([load('data/summits.json'), load('data/roads.json')]);
  $('filters').innerHTML = TOWNS.map((t) => `<button type="button" data-town="${t}">${t}</button>`).join('');
  $('filters').addEventListener('click', (e) => { if (e.target.dataset.town) render(summits, roads, e.target.dataset.town); });
  // A greyed-out pin belongs to a hidden climb, so show everything before jumping to it.
  $('map').addEventListener('click', (e) => { if (e.target.closest('.pin.off')) render(summits, roads, 'Anywhere'); });
  render(summits, roads, 'Anywhere');
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
}

start().catch((error) => {
  console.error(error);
  $('summits').innerHTML = '<p>The climbs could not be loaded. Please refresh the page.</p>';
});
