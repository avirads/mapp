# mapp

One web page that holds an app, a map and data in the browser, with no server behind it.

mapp ships with no app, map or data of its own and knows nothing about any particular app. You give it files; it
keeps them in this browser, shows what they can show, and hands each one back as a file when asked.

## What it does

- **Imports three kinds of file**, recognised by their content: an app (`.html`), a map (`.pmtiles`) and data
  (`.json`, `.json.gz`, GeoJSON). Drop them on the page or pick them with the Import button.
- **Shows data with no app at all**: cards, filters built from the data's own columns, a 2D map, and a 3D globe
  with VR and AR modes where the device supports them.
- **Runs an app when one is loaded** and passes the current filters to it.
- **Shares storage with an app** that declares how, through one line in its `<head>`
  (see [docs/storage-contract.md](docs/storage-contract.md)).
- **Exports each part separately**: the app, the map, the data.
- **Saves itself as one file** with its libraries inside, to carry on a USB stick or open from a folder.

Everything stays in the browser it was imported into. Nothing is sent anywhere.

## Use it

Serve the folder with any static web server and open `index.html`:

```sh
python3 -m http.server 8080      # then open http://localhost:8080/
```

Then drop a data file on the page. To get a copy that needs no server, press **Save shell** and open the saved
`mapp.html` from wherever you put it.

VR and AR need a secure address (`https://` or `localhost`) and a headset or an AR-capable phone.

## What is here

| Path | What it is |
|---|---|
| `index.html` | The page: import, export, cards, filters, 2D map, 3D globe, VR and AR. |
| `onefile.js` | Turns a web page into one self-contained `.html` file. mapp uses it to save itself; an app can use it to export itself. |
| `lib/` | The map libraries the page loads (see [THIRD-PARTY.md](THIRD-PARTY.md)). |
| `scripts/build-basemap.sh` | Makes a map file (PMTiles) for a bounding box from the Protomaps daily build. |
| `scripts/build-basemap-tiers.sh` | Makes three whole-world map files: zoom 3 (about 2 MB), zoom 5 (about 15 MB), zoom 7 (about 190 MB). |
| `docs/storage-contract.md` | How an app declares the storage it shares with mapp. |
| `tests/test_onefile.js` | Tests for `onefile.js`, for the page's own file references, and that the page stays generic. |

## Making a map file

```sh
bash scripts/build-basemap-tiers.sh                       # the three world tiers, into tiles/
NAME=basemap-india MAXZOOM=8 BBOX=67.5,5.5,98.0,37.5 bash scripts/build-basemap.sh
DRY=1 MAXZOOM=10 bash scripts/build-basemap.sh            # only say how big it would be
```

The scripts download the `pmtiles` command if it is not installed, and only the parts of the source map the
bounding box needs. Each zoom level deeper is roughly three to four times the size.

## Exporting an app as one file

```html
<script src="onefile.js"></script>
<script>
async function exportApp() {
  var html = await onefile(location.href, {
    head: '<script>window.STANDALONE=true;<\/script>',      // lets the copy know it is the saved one
    drop: [/<link rel="manifest"[^>]*>\s*/]                  // links that would point nowhere
  });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], {type: 'text/html'}));
  a.download = 'app.html';
  a.click();
}
</script>
```

Scripts and stylesheets on the page's own host are put inside the file. Addresses on other hosts are left as links.

## Tests

```sh
node tests/test_onefile.js
```

## Licence

MIT, see [LICENSE](LICENSE). The libraries in `lib/` keep their own licences, listed in [THIRD-PARTY.md](THIRD-PARTY.md).

## Where it came from

mapp was the "base template" inside another project, written from the start to know nothing about that project.
It was moved here so that several apps can share one base.
