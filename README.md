# adityagupta.dev

Source for my personal website.

## Stack

Built with [Eleventy](https://www.11ty.dev/). Every page is minified with CSS and JS inlined, and [Pagefind](https://pagefind.app/) builds the site-wide search index after each build. The index loads only when the search box is focused.

## Structure

- `src/index.njk`, `blog.njk`, `width.njk`: pages
- `src/blog/*.html`: blog posts
- `src/_data/width.md`: the WIDTH log
- `src/_includes/`: base and post layouts
- `src/assets/`: `style.css`, `site.js` (search, all pages), `home.js` (home page only), inlined at build time
- `public/`: static files copied as-is (`robots.txt`)
- `dist/`: generated output (gitignored)

## Writing

A blog post is `src/blog/<slug>.html` (or `.md`) with front matter:

```html
---
title: My post
date: 2026-12-03
description: One line summary.
---
<p>Body.</p>
```

It is published at `/blog/<slug>/`. The blog index and sitemap are generated automatically.

WIDTH entries go in `src/_data/width.md` under a `## YYYY-MM-DD` heading, in Markdown.

## Build

```sh
npm ci
npm run build   # builds into dist/ and the search index
npm run dev     # local server on :8090 with live reload
```

Pushes to `master` run `.github/workflows/production.yml`, which publishes the contents of `dist/` to the `production` branch. Keep the GitHub Pages custom domain in `public/CNAME` so Eleventy copies it into every build. Changes made only on `production` are overwritten by the next deploy.

## Page counter

`counter/` is a standalone Rust service. Each page sends one `POST /count`, which increments and returns the same site-wide total (`{"count":42}`). Reloads count; restoring a page from the browser's back/forward cache does not. It measures page loads, not unique visitors, and stores only the total. Loads without JavaScript or a working connection to the counter may be missed.

1. Run `cargo build --release --locked --manifest-path counter/Cargo.toml` and deploy `counter/target/release/page-counter` separately from GitHub Pages. Expose it over HTTPS using your host or a reverse proxy.
2. Run one instance. It listens on `0.0.0.0:$PORT` (`8080` by default). Set `COUNT_FILE` to a writable path on a persistent volume (e.g. `/data/count.txt`; the parent directory must exist). `SITE_ORIGIN` defaults to `https://adityagupta.dev`. If overriding it, use the exact origin without a trailing slash.
3. The production workflow defaults to `https://jlkn7c4zzc.nyahost.in/count`. To switch endpoints, set the GitHub Actions repository variable `COUNTER_URL` to the new full HTTPS endpoint and rebuild. Local builds without `COUNTER_URL` make no counter requests.

For local testing, run these in separate terminals:

```sh
BIND_ADDR=127.0.0.1 PORT=8091 SITE_ORIGIN=http://localhost:8090 cargo run --locked --manifest-path counter/Cargo.toml
COUNTER_URL=http://localhost:8091/count npm run dev
```

Open `http://localhost:8090`. The endpoint checks browser origins, but this is not bot protection: non-browser clients can spoof the `Origin` header.
