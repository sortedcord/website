import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import CleanCSS from 'clean-css';
import { minify as minifyHtml } from 'html-minifier-terser';
import { minify as minifyJs } from 'terser';
import * as pagefind from 'pagefind';

const assetsDir = path.resolve('src/assets');
const cache = new Map();

const htmlOptions = {
  collapseWhitespace: true,
  removeComments: true,
  removeRedundantAttributes: true,
  removeScriptTypeAttributes: true,
  removeStyleLinkTypeAttributes: true,
  useShortDoctype: true,
  minifyCSS: false,
  minifyJS: false
};

const toDate = value => new Date(value instanceof Date ? value : String(value).slice(0, 10));
const isoDate = value => toDate(value).toISOString().slice(0, 10);

async function inlineAsset(name) {
  const file = path.join(assetsDir, name);
  const mtime = fs.statSync(file).mtimeMs;
  const cached = cache.get(file);
  if (cached && cached.mtime === mtime) return cached.output;

  const source = fs.readFileSync(file, 'utf8');
  let output;
  if (name.endsWith('.css')) {
    const result = new CleanCSS({ level: 2 }).minify(source);
    if (result.errors.length) throw new Error(`${name}: ${result.errors.join('\n')}`);
    output = result.styles;
  } else {
    const result = await minifyJs(source, { compress: true, mangle: true });
    if (!result.code) throw new Error(`${name}: minification produced no output`);
    output = result.code;
  }
  cache.set(file, { mtime, output });
  return output;
}

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ public: '/' });
  eleventyConfig.addWatchTarget('src/assets');

  // Native widths of the 20px-high flat-square SVGs in public/badges/.
  const badgeWidths = new Map(Object.entries({
    C: 35, Expo: 55, Go: 43, JavaScript: 85, OpenCore: 65,
    OpenCL: 71, Python: 67, Rust: 53, TypeScript: 87
  }));
  eleventyConfig.addShortcode('badges', (...names) => names.map(name => {
    const width = badgeWidths.get(name);
    if (!width) throw new Error(`Unknown project badge: ${name}`);
    return `<span class="tech-badge" style="width:${width}px">${name}<img hidden width="${width}" height="20" alt="" data-src="/badges/${name.toLowerCase()}.svg"></span>`;
  }).join(' '));

  eleventyConfig.addFilter('isoDate', isoDate);
  eleventyConfig.addGlobalData('siteUpdated', () => {
    try {
      return execFileSync('git', ['log', '-1', '--format=%cs'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore']
      }).trim();
    } catch {
      return '';
    }
  });

  eleventyConfig.addFilter('dateLabel', (value, month = 'long') =>
    toDate(value).toLocaleDateString('en-US', {
      year: 'numeric',
      month,
      day: 'numeric',
      timeZone: 'UTC'
    })
  );
  eleventyConfig.addFilter('latestDate', items => {
    const dates = (items || []).map(item => item.date.getTime());
    return dates.length ? isoDate(new Date(Math.max(...dates))) : '';
  });

  // Inline CSS and JS into each page, then minify the HTML.
  eleventyConfig.addTransform('inline-and-minify', async function (content) {
    if (!(this.page.outputPath || '').endsWith('.html')) return content;

    const links = [...content.matchAll(/<link rel="stylesheet" href="\/([\w.-]+\.css)">/g)];
    const scripts = [...content.matchAll(/<script src="\/([\w.-]+\.js)"><\/script>/g)];
    for (const [tag, name] of links) {
      const css = await inlineAsset(name);
      content = content.replace(tag, () => `<style>${css}</style>`);
    }
    for (const [tag, name] of scripts) {
      if (name === 'pagefind.js') continue;
      const js = await inlineAsset(name);
      content = content.replace(tag, () => `<script>${js}</script>`);
    }
    return minifyHtml(content, htmlOptions);
  });

  // Build the search index over the generated site.
  eleventyConfig.on('eleventy.after', async ({ dir }) => {
    const { index, errors } = await pagefind.createIndex();
    if (errors.length) throw new Error(errors.join('\n'));
    await index.addDirectory({ path: dir.output });
    await index.writeFiles({ outputPath: path.join(dir.output, 'pagefind') });
    await pagefind.close();
  });

  return {
    dir: { input: 'src', output: 'dist', includes: '_includes', data: '_data' },
    htmlTemplateEngine: 'njk',
    markdownTemplateEngine: 'njk'
  };
}
