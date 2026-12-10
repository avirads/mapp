# The storage contract

mapp keeps three things in the browser: an app, a map and data. An app that wants to read the map and data mapp
holds says so with one line in its `<head>`. mapp reads that line when the app is imported and from then on copies
the data and the map into the database the app named.

An app that declares nothing still runs inside mapp; it just does not get the data handed to it.

## The line

```html
<meta name="shell-storage" content='{"name":"myapp","db":"myapp","version":1,"store":"data",
  "dataKey":"rows","mapKey":"basemap","mapNameKey":"basemap_name",
  "key":["id"],"facets":["kind","country"],
  "envelope":{"format":"myapp-data","version":1}}'>
```

The content is JSON. Write it in single quotes, or in double quotes with every `"` inside written as `&quot;`.

| Field | Needed | Meaning |
|---|---|---|
| `db` | yes | Name of the IndexedDB database the app reads. Without it nothing is shared. |
| `version` | no (1) | Version the database is opened with. |
| `store` | no (`data`) | Object store inside that database. mapp creates it when it is missing. |
| `dataKey` | no (`rows`) | Key the records are written under. |
| `mapKey` | no | Key the map file is written under. Leave it out and the map is not shared. |
| `mapNameKey` | no (`<mapKey>_name`) | Key the map's file name is written under. |
| `key` | no | Fields that together identify one record. Imported files then replace records with the same key; without it, imported records are added to the ones already there. |
| `facets` | no | Columns to offer as filters, in this order. Without it mapp picks columns from the data. |
| `envelope` | no | Fields wrapped around the records when data is exported (see below). |
| `name` | no | Short name used in exported file names. |

## What the app finds in its database

Under `dataKey`:

```js
{ rows: [ {...}, {...} ],   // the records
  sig: "file:1765360000000", // changes whenever the data changes
  ts: 1765360000000 }        // when mapp wrote it (milliseconds)
```

Under `mapKey`: the map as a `Blob` (a PMTiles v3 file). Under `mapNameKey`: its file name.

The app reads these when it starts. Compare `sig` with the one last seen to know whether the data changed.

## Filters

When someone changes a filter in mapp while the app is on screen, mapp posts a message to the app's window:

```js
{ type: "shell-filters", filters: { country: "IN", kind: "" }, q: "search text" }
```

`filters` holds one entry per filter column; an empty string means "all". The app may ignore it.

## Data files

mapp reads data from `.json`, `.json.gz` and GeoJSON files. It accepts:

- a list of records: `[ {...}, {...} ]`
- an object with a `rows` list, or with any one list inside it
- a GeoJSON `FeatureCollection`; each point feature becomes a record with `lat` and `lng` added from its coordinates

A record is plotted on the map when it has a latitude and a longitude under one of the usual names
(`lat`/`lng`, `latitude`/`longitude`, `lat`/`lon`).

On export, with an `envelope` declared, the file is:

```js
{ ...envelope, exported: "2026-12-10T10:00:00.000Z", count: 2, rows: [ ... ] }
```

Without one it is the bare list of records.

## What mapp keeps for itself

mapp's own database is `offline-shell` (store `data`), with the keys `app`, `map`, `map_name`, `cfg` (the contract
of the imported app) and `rows`. The app should not write there; its own database is the one it declared.
