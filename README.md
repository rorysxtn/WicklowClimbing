# Dublin and Wicklow climbs

Gradient profiles of the road climbs around Dublin and Wicklow, grouped by the summit they share. Plain HTML, CSS and JavaScript, with nothing to install or build.

## See it on your computer

```
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` directly won't work, because browsers block it from loading the data files.

## Publish it

In the repository on GitHub, open **Settings > Pages** and set **Source** to **GitHub Actions**. After that, every push to `main` updates the site.

## Change things

| To change | Edit |
|---|---|
| Summit names, text and which roads meet | `data/summits.json` |
| Each road's name, figures and profile | `data/roads.json` (the name is what the list and captions show) |
| Your portrait and photos | add files to `photos/`, then name them in `js/photos.js` |
| Colours, type and spacing | `css/style.css` |

In `summits.json`, each entry in `pairs` is one drawing: the first road climbs from the left, the second from the right. One road on its own is fine.

## Add or replace a climb from a GPX file

Shay Elliott and Slieve Maan only have averages so far (`shay_l`, `shay_g`, `maan_g`, `maan_a`). With a GPX that runs from the foot to the summit:

```
python3 tools/gpx_to_road.py shay.gpx --id shay_l --name "Shay Elliott from Laragh" --via "Military Road" --near Laragh --top 383 --write
```

Add `--reverse` if you recorded it going down. Trim the GPX to the climb first, so it doesn't include where you started your ride.

## Where the data comes from

Most profiles come from Garmin ride recordings, shifted to match published summit heights. The files hold only the climbs: no dates, times, power or heart rate. Averages marked `averageOnly` are from Climbfinder.
