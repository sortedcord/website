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

Pushes to `master` run `.github/workflows/production.yml`, which publishes the contents of `dist/` to the `production` branch.
