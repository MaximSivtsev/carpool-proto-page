// The id of the Google Sheet the page reads when RIDES_SOURCE is 'sheet': readable by anyone with the link, with tabs "rides" and "points"
// (see README.md, "Rides from a sheet"). Empty with RIDES_SOURCE 'sheet': the page shows the load error, never the fixture.
// Only the fake-data template's id belongs in the repo; the sheet with real rides is set at deploy time, not committed.
export const RIDES_SHEET_ID = '';
export const sheetCsvUrl = (id, tab) => `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}`;

// 'fixture': made-up scenarios in fixtures/rides.json. 'snapshot': fixtures/sheet-*.csv, a copy of the fake-data template
// written by tools/sheet_snapshot.py (not live: re-run the sync after the sheet changes). 'sheet': live from RIDES_SHEET_ID.
// 'apps_script': live from the script bound to the sheet (apps-script/Code.gs). Never set here: tools/build_apps_script.py
// rewrites the next line in its copy of this file, and fails if the line is not exactly as below.
export const RIDES_SOURCE = 'snapshot';
