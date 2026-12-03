# adityagupta.dev

Source for my personal website.

## Structure

- `src/` — HTML, CSS, and JavaScript source
- `public/` — static files copied as-is (`robots.txt`, `sitemap.xml`)
- `build.js` — inlines and minifies assets into a single `dist/index.html`
- `dist/` — generated output (gitignored)

## Build

```sh
npm ci
npm run build
```

Pushes to `master` run `.github/workflows/production.yml`, which publishes the contents of `dist/` to the `production` branch.
