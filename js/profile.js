// Draws the climb profiles.
//   drawProfile(left, right)  one summit with a road up either side (wide screens)
//   drawProfile(road, null)   one road climbing left to right
//   drawSkyline(...)          a small silhouette, on the same scale for every summit

const last = (list) => list[list.length - 1];
const f = (n) => n.toFixed(1);
const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const WIDE = { width: 1128, base: 250, rise: 146, foot: 46, minBlock: 19, lead: 34 };
const SMALL = { width: 660, base: 220, rise: 120, foot: 42, minBlock: 19, lead: 26 };
const NARROW = { width: 350, base: 170, rise: 88, foot: 34, minBlock: 16, lead: 18 };

// Shade by the rounded number, so the colour always agrees with the label.
const shade = (gradient) => {
  const g = Math.round(gradient);
  if (g < 0) return 0;
  return g < 3 ? 1 : g < 6 ? 2 : g < 8 ? 3 : g < 10 ? 4 : 5;
};

// Join neighbouring blocks, counting down from the top, until each is wide enough for its number.
function joinBlocks(road, scale, minBlock) {
  const { distance, altitude } = road;
  if (road.averageOnly) return road;
  const usual = distance[distance.length - 1] - distance[distance.length - 2];
  const size = Math.ceil(minBlock / (usual * scale));
  if (size < 2) return road;
  const keep = [];
  for (let i = distance.length - 1; i > 0; i -= size) keep.unshift(i);
  if (keep[0] <= size / 3 && keep.length > 1) keep[0] = 0;
  else keep.unshift(0);
  const d = keep.map((i) => distance[i]);
  const a = keep.map((i) => altitude[i]);
  return { ...road, distance: d, altitude: a, gradient: d.slice(1).map((km, i) => ((a[i + 1] - a[i]) / (km - d[i])) / 10) };
}

export function drawProfile(left, right, { narrow = false, markers = false } = {}) {
  const S = narrow ? NARROW : markers ? SMALL : WIDE;
  const { width: W, base: BASE } = S;
  const total = last(left.distance) + (right ? last(right.distance) : 0);
  const scale = W / total;
  const roads = (right ? [left, right] : [left]).map((r) => joinBlocks(r, scale, S.minBlock));
  const peak = last(left.distance) * scale;
  const altitudes = [left, right].filter(Boolean).flatMap((r) => r.altitude);
  const low = Math.min(...altitudes);
  const high = Math.max(...altitudes);
  const y = (m) => BASE - S.foot - ((m - low) / (high - low)) * S.rise;
  const steps = [0.5, 1, 2, 4];
  const step = steps.find((s) => s * scale > (narrow ? 34 : 75)) || 4;
  const clampX = (x, room) => Math.min(W - room, Math.max(room, x));

  const blocks = [];
  const texts = [];
  const ridge = [];
  const spots = {};
  let leads = '';
  let arrows = '';
  let ticks = `M0 ${BASE}H${W}`;

  roads.forEach((road, side) => {
    const x = (km) => (side === 0 ? km * scale : W - km * scale);
    const length = last(road.distance);
    const points = road.distance.map((km, i) => `${f(x(km))} ${f(y(road.altitude[i]))}`);

    road.gradient.forEach((g, i) => {
      const [k0, k1] = [road.distance[i], road.distance[i + 1]];
      const [x0, x1] = [x(k0), x(k1)];
      const s = shade(g);
      const tip = road.averageOnly
        ? `${road.name}: ${g}% average`
        : `${road.name}: ${g.toFixed(1)}%, from ${(length - k0).toFixed(1)} to ${(length - k1).toFixed(1)} km to go`;
      blocks.push(`<path class="block ${road.averageOnly ? 'outline' : `b${s}`}" d="M${f(x0)} ${BASE}V${f(y(road.altitude[i]))}L${f(x1)} ${f(y(road.altitude[i + 1]))}V${BASE}Z"><title>${escape(tip)}</title></path>`);
      const mid = (x0 + x1) / 2;
      if (road.averageOnly) {
        texts.push(`<text class="on-light" x="${f(mid)}" y="${BASE - 14}">${g}% average</text>`);
      } else if (Math.abs(x1 - x0) >= S.minBlock - 3) {
        texts.push(`<text class="${s > 2 ? 'on-dark' : 'on-light'}" x="${f(mid)}" y="${BASE - 14}">${Math.round(g)}</text>`);
        if (side === 0 && (!spots.block || g > spots.block.g)) spots.block = { g, x: mid, y: BASE - 38 };
      }
    });
    ridge.push(...(side === 0 ? points : points.reverse()));

    // A small arrow over the foot of each road, pointing the way you climb.
    const dir = side === 0 ? 1 : -1;
    const reach = 40 / scale; // km covered by the arrow
    const n = road.distance.findIndex((km) => km >= reach);
    const part = (reach - road.distance[n - 1]) / (road.distance[n] - road.distance[n - 1]);
    const tipAltitude = road.altitude[n - 1] + part * (road.altitude[n] - road.altitude[n - 1]);
    const ay = y(Math.max(tipAltitude, ...road.altitude.slice(0, n))) - 14;
    const ax = x(0) + dir * 4;
    arrows += `M${f(ax)} ${f(ay)}h${dir * 34}m${-dir * 7} -5l${dir * 7} 5l${-dir * 7} 5`;
    spots[side === 0 ? 'start' : 'end'] = { x: ax + dir * 52, y: ay };

    (road.marks || []).forEach((mark) => {
      const i = Math.max(0, road.distance.findLastIndex((km) => km <= mark.km));
      const [mx, my] = [x(mark.km), y(road.altitude[i])];
      leads += `M${f(mx)} ${f(my - S.lead)}V${f(my - 4)}`;
      // On small drawings the label sits to the left, clear of the road as it climbs.
      const at = narrow ? `class="label left" x="${f(mx + 5)}"` : `class="label" x="${f(clampX(mx, 32))}"`;
      texts.push(`<text ${at} y="${f(my - S.lead - 6)}">${escape(mark.label)}</text>`);
    });

    for (let km = step; km <= length; km += step) {
      const kx = x(length - km);
      if (kx < 8 || kx > W - 8 || Math.abs(kx - Math.min(peak, W - 14)) < 24) continue;
      ticks += `M${f(kx)} ${BASE}v6`;
      texts.push(`<text class="km" x="${f(kx)}" y="${BASE + 20}">${km}</text>`);
      if (side === 0 && !spots.km) spots.km = { x: kx, y: BASE + 40 };
    }
  });

  const top = last(left.altitude);
  leads += `M${f(Math.min(peak, W - 0.5))} 22V${f(y(top))}`;
  texts.push(`<text class="label" x="${f(clampX(peak, 24))}" y="16">${top.toLocaleString('en')} m</text>`);
  texts.push(`<text class="km" x="${f(Math.min(peak, W - 14))}" y="${BASE + 20}">Top</text>`);

  const badge = (n, spot) => spot ? `<circle class="badge" cx="${f(spot.x)}" cy="${f(spot.y)}" r="10"/><text class="on-dark" x="${f(spot.x)}" y="${f(spot.y + 4)}">${n}</text>` : '';
  const badges = markers ? badge(1, spots.start) + badge(1, spots.end) + badge(2, spots.block) + badge(3, spots.km) : '';
  const label = right
    ? `Profile over the summit: ${left.name} climbs from the left, ${right.name} from the right`
    : `Profile of ${left.name}, climbing from left to right`;

  return `<svg class="profile${narrow ? ' narrow' : ''}" viewBox="0 0 ${W} ${BASE + (markers ? 52 : 28)}" role="img" aria-label="${escape(label)}">
${blocks.join('')}
<path class="ridge" d="M${ridge.join('L')}"/><path class="lead" d="${leads}"/><path class="lead" d="${arrows}"/><path class="axis" d="${ticks}"/>
${texts.join('')}${badges}
</svg>`;
}

// Every silhouette uses the same scale: KM px per km across, 0.15 px per metre up from sea level.
const M = 0.15, SKY = 114;
export const roadLength = (left, right) => last(left.distance) + (right ? last(right.distance) : 0);

export function drawSkyline(left, right, KM) {
  const width = roadLength(left, right) * KM;
  const y = (m) => SKY - m * M;
  const up = left.distance.map((d, i) => `${f(d * KM)} ${f(y(left.altitude[i]))}`);
  const down = right ? right.distance.map((d, i) => `${f(width - d * KM)} ${f(y(right.altitude[i]))}`).reverse() : [];
  return `<svg width="${f(width)}" height="${SKY + 1}" viewBox="0 0 ${f(width)} ${SKY + 1}" aria-hidden="true"><path class="${left.averageOnly ? 'outline' : 'solid'}" d="M0 ${SKY}L${[...up, ...down].join('L')}L${f(width)} ${SKY}Z"/></svg>`;
}
