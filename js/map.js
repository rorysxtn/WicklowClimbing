// Sketch map: real road lines on a plain background, with a numbered link for each summit.

const WEST = -6.56, NORTH = 53.31, LON = 0.49, LAT = 0.392;
const W = 360, H = 480;
const px = (lon) => ((lon - WEST) / LON) * W;
const py = (lat) => ((NORTH - lat) / LAT) * H;
const line = (points) => 'M' + points.map(([lon, lat]) => `${px(lon).toFixed(1)} ${py(lat).toFixed(1)}`).join('L');
const place = (lon, lat) => `left:${((px(lon) / W) * 100).toFixed(2)}%;top:${((py(lat) / H) * 100).toFixed(2)}%`;

const TOWNS = [
  ['Dublin', -6.285, 53.302], ['Enniskerry', -6.175, 53.213], ['Roundwood', -6.21, 53.066],
  ['Laragh', -6.284, 53.012], ['Kilbride', -6.545, 53.203], ['Glenmalure', -6.322, 52.963]
];
const SEA = [[-6.13, 53.33], [-6.125, 53.28], [-6.1, 53.265], [-6.115, 53.235], [-6.098, 53.2], [-6.07, 53.17], [-6.04, 53.12], [-6.03, 53.33]];
// Military Road south of Laragh: sketched, because there is no recording of it yet.
const SKETCH = [[-6.297, 53.008], [-6.29, 52.995], [-6.305, 52.984], [-6.315, 52.972], [-6.335, 52.965], [-6.35, 52.955], [-6.365, 52.943], [-6.385, 52.93]];

export function drawMap(summits, roads, isOn) {
  const path = (on) => Object.values(roads).filter((r) => r.road && isOn(r) === on).map((r) => line(r.road)).join('');
  const stroke = (d, colour, width, extra = '') =>
    d && `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

  const pins = summits.map((s, i) => {
    const on = s.pairs.flat().some((id) => isOn(roads[id]));
    return `<a class="pin${on ? '' : ' off'}" href="#${s.id}" style="${place(...s.at)}" aria-label="${i + 1}, ${s.name}" title="${s.name}"><span>${i + 1}</span></a>`;
  });

  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
<path d="${line(SEA)}Z" fill="#dedede"/>
${stroke(line(SKETCH), '#8a8a8a', 2, 'stroke-dasharray="4 4"')}${stroke(path(false), '#ababab', 2)}${stroke(path(true), '#1a1a1a', 2.6)}
</svg>${TOWNS.map(([name, lon, lat]) => `<span class="town" style="${place(lon, lat)}">${name}</span>`).join('')}${pins.join('')}`;
}
