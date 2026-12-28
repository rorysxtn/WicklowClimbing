// Draws one summit as a mountain: one road climbing from the left, one from the right.
// With only one road, the drawing climbs from left to right and stops at the top.

const WIDTH = 1128;
const BASE = 250; // y of the ground line
const RISE = 146; // drawn height between the lowest and highest point

const last = (list) => list[list.length - 1];
const f = (n) => n.toFixed(1);
const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Shade by the rounded number, so the colour always agrees with the label.
const shade = (gradient) => {
  const g = Math.round(gradient);
  if (g < 0) return 0;
  return g < 3 ? 1 : g < 6 ? 2 : g < 8 ? 3 : g < 10 ? 4 : 5;
};

export function drawProfile(left, right) {
  const roads = right ? [left, right] : [left];
  const total = roads.reduce((sum, r) => sum + last(r.distance), 0);
  const scale = WIDTH / total;
  const peak = last(left.distance) * scale;
  const altitudes = roads.flatMap((r) => r.altitude);
  const low = Math.min(...altitudes);
  const high = Math.max(...altitudes);
  const y = (m) => BASE - 46 - ((m - low) / (high - low)) * RISE;
  const step = total < 3 ? 0.5 : total > 16 ? 2 : 1;

  const blocks = [];
  const texts = [];
  const ridge = [];
  let leads = '';
  let ticks = `M0 ${BASE}H${WIDTH}`;

  roads.forEach((road, side) => {
    const x = (km) => (side === 0 ? km * scale : WIDTH - km * scale);
    const length = last(road.distance);
    const points = road.distance.map((km, i) => `${f(x(km))} ${f(y(road.altitude[i]))}`);

    road.gradient.forEach((g, i) => {
      const [k0, k1] = [road.distance[i], road.distance[i + 1]];
      const [x0, x1] = [x(k0), x(k1)];
      const s = shade(g);
      const tip = road.averageOnly
        ? `${road.name}: ${g}% average`
        : `${road.name}: ${g}%, from ${(length - k0).toFixed(1)} to ${(length - k1).toFixed(1)} km to go`;
      blocks.push(
        `<path class="block b${s}" d="M${f(x0)} ${BASE}V${f(y(road.altitude[i]))}L${f(x1)} ${f(y(road.altitude[i + 1]))}V${BASE}Z"><title>${escape(tip)}</title></path>`
      );
      if (Math.abs(x1 - x0) > 19) {
        const label = Math.round(g) + (road.averageOnly ? '% average' : '');
        texts.push(`<text class="${s > 2 ? 'on-dark' : 'on-light'}" x="${f((x0 + x1) / 2)}" y="236">${label}</text>`);
      }
    });

    ridge.push(...(side === 0 ? points : points.reverse()));

    (road.marks || []).forEach((mark) => {
      const i = Math.max(0, road.distance.findLastIndex((km) => km <= mark.km));
      const [mx, my] = [x(mark.km), y(road.altitude[i])];
      leads += `M${f(mx)} ${f(my - 34)}V${f(my - 4)}`;
      texts.push(`<text class="label" x="${f(mx)}" y="${f(my - 40)}">${escape(mark.label)}</text>`);
    });

    for (let km = step; km <= length; km += step) {
      const kx = x(length - km);
      if (kx < 8 || kx > WIDTH - 8) continue;
      ticks += `M${f(kx)} ${BASE}v6`;
      texts.push(`<text class="km" x="${f(kx)}" y="270">${km}</text>`);
    }
  });

  const top = last(left.altitude);
  const labelX = Math.min(WIDTH - 24, Math.max(24, peak));
  leads += `M${f(Math.min(peak, WIDTH - 0.5))} 22V${f(y(top))}`;
  texts.push(`<text class="label" x="${f(labelX)}" y="16">${top.toLocaleString('en')} m</text>`);
  texts.push(`<text class="km" x="${f(Math.min(peak, WIDTH - 14))}" y="270">Top</text>`);

  const label = right
    ? `Profile over the summit, from ${left.name} on the left to ${right.name} on the right`
    : `Profile of ${left.name} to the top`;

  return `<svg class="profile" viewBox="0 0 ${WIDTH} 280" role="img" aria-label="${escape(label)}">
${blocks.join('')}
<path class="ridge" d="M${ridge.join('L')}"/><path class="lead" d="${leads}"/><path class="axis" d="${ticks}"/>
${texts.join('')}
</svg>`;
}
