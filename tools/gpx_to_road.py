#!/usr/bin/env python3
"""Turn a GPX file of one climb into an entry for data/roads.json.

    python3 tools/gpx_to_road.py climb.gpx --id shay_l --name Laragh \
        --via "Military Road" --near Laragh --top 383

The GPX should start at the foot and end at the summit. If it is a descent, add --reverse.
--top is the published summit height: the whole profile is shifted to match it.
Prints the entry. Add --write to save it into data/roads.json. Needs only Python 3.
"""
import argparse, json, math, pathlib
import xml.etree.ElementTree as ET


def read(path):
    points = []
    for node in ET.parse(path).iter():
        if node.tag.split('}')[-1] in ('trkpt', 'rtept'):
            ele = next((c.text for c in node if c.tag.split('}')[-1] == 'ele'), None)
            if ele is not None:
                points.append((float(node.get('lat')), float(node.get('lon')), float(ele)))
    if len(points) < 2:
        raise SystemExit('No track points with elevation in that file.')
    return points


def metres(a, b):
    la, lb = math.radians(a[0]), math.radians(b[0])
    h = math.sin((lb - la) / 2) ** 2 + math.cos(la) * math.cos(lb) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 12742000 * math.asin(math.sqrt(h))


def at(x, xs, ys):
    for i in range(1, len(xs)):
        if x <= xs[i]:
            span = xs[i] - xs[i - 1]
            return ys[i] if span == 0 else ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / span
    return ys[-1]


def build(points, args):
    if args.reverse:
        points = points[::-1]
    dist = [0.0]
    for a, b in zip(points, points[1:]):
        dist.append(dist[-1] + metres(a, b))
    length = dist[-1]
    ele = [p[2] for p in points]

    # Resample every 50 m and smooth over 250 m, which removes GPS noise.
    grid = [i * 50 for i in range(int(length // 50) + 1)] + [length]
    raw = [at(x, dist, ele) for x in grid]
    smooth = []
    for i in range(len(raw)):
        window = [raw[min(len(raw) - 1, max(0, j))] for j in range(i - 2, i + 3)]
        smooth.append(sum(window) / 5)
    if args.top is not None:
        smooth = [e + args.top - smooth[-1] for e in smooth]

    # Blocks are measured down from the summit, so any short one is at the foot.
    size = args.block or (100 if length < 2500 else 250 if length < 6000 else 500)
    edges = [length - size * k for k in range(int(length // size) + 1)][::-1]
    if edges[0] > size * 0.3:
        edges.insert(0, 0.0)
    else:
        edges[0] = 0.0
    alt = [at(x, grid, smooth) for x in edges]
    grad = [(alt[i + 1] - alt[i]) / (edges[i + 1] - edges[i]) * 100 for i in range(len(edges) - 1)]

    road = [points[0]]
    for p in points:
        if metres(road[-1], p) > 280:
            road.append(p)
    road.append(points[-1])

    return {
        'name': args.name, 'via': args.via, 'near': args.near,
        'km': round(length / 1000, 1),
        'climb': round(sum(max(0, b - a) for a, b in zip(alt, alt[1:]))),
        'avg': round((alt[-1] - alt[0]) / length * 100, 1),
        'steepest': {'pct': round(max(grad), 1), 'over': size},
        'distance': [round(x / 1000, 2) for x in edges],
        'altitude': [round(a) for a in alt],
        'gradient': [round(g, 1) for g in grad],
        'road': [[round(p[1], 4), round(p[0], 4)] for p in road],
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('gpx')
    ap.add_argument('--id', required=True, help='key in roads.json; an existing key is replaced')
    ap.add_argument('--name', required=True)
    ap.add_argument('--via', default='')
    ap.add_argument('--near', default='', help='Dublin, Enniskerry, Roundwood or Laragh, for the filter')
    ap.add_argument('--top', type=float, help='published summit height in metres')
    ap.add_argument('--block', type=int, help='block length in metres')
    ap.add_argument('--reverse', action='store_true')
    ap.add_argument('--write', action='store_true')
    args = ap.parse_args()

    entry = build(read(args.gpx), args)
    if not args.write:
        print(json.dumps({args.id: entry}, ensure_ascii=False, indent=1))
        return
    path = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'roads.json'
    roads = json.loads(path.read_text(encoding='utf-8'))
    old = roads.get(args.id, {})
    if 'marks' in old:
        entry['marks'] = old['marks']
    roads[args.id] = entry
    lines = ',\n'.join(f'{json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}' for k, v in roads.items())
    path.write_text('{\n' + lines + '\n}\n', encoding='utf-8')
    print(f"Saved {args.id}: {entry['km']} km at {entry['avg']}%")


if __name__ == '__main__':
    main()
