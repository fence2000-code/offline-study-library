# Offline Study Library

A small, offline-first study library for high school and college students. The first version is a static installable web app that runs on Windows, macOS, and Linux in a modern browser.

## MVP features

- Import PDFs, notes, videos, and other files from your computer.
- Add a course and optional description to each item.
- Search titles, filenames, courses, and descriptions.
- Open saved materials while offline after the app has been loaded once.
- Keep materials in the browser's local IndexedDB storage; there are no accounts or cloud sync.

## Run locally

Service workers require HTTPS or localhost. From the repository directory, run:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Visit once while connected, then the app shell and saved materials are available offline in that browser profile. You can also deploy the static files to any HTTPS host, including GitHub Pages.

## Important storage note

Imported files stay in the local browser profile on that computer. Clearing browser site data, using a different browser/profile, or browser storage eviction can remove them. This MVP does not sync or back up files. Search covers saved metadata (title, filename, course, and description), not the contents of PDFs or videos.
