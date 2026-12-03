const fs = require('node:fs');
const path = require('node:path');
const { minify } = require('html-minifier-terser');
const CleanCSS = require('clean-css');
const { minify: minifyJs } = require('terser');

const root = __dirname;
const srcDir = path.join(root, 'src');
const publicDir = path.join(root, 'public');
const outDir = path.join(root, 'dist');

async function build() {
  const html = fs.readFileSync(path.join(srcDir, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(srcDir, 'style.css'), 'utf8');
  const js = fs.readFileSync(path.join(srcDir, 'script.js'), 'utf8');

  const minifiedCss = new CleanCSS({ level: 2 }).minify(css);
  if (minifiedCss.errors.length) {
    throw new Error(minifiedCss.errors.join('\n'));
  }

  const minifiedJs = await minifyJs(js, { compress: true, mangle: true });
  if (!minifiedJs.code) {
    throw new Error('JavaScript minification produced no output');
  }

  const withAssets = html
    .replace('<link rel="stylesheet" href="style.css">', () => `<style>${minifiedCss.styles}</style>`)
    .replace('<script src="script.js"></script>', () => `<script>${minifiedJs.code}</script>`);

  if (withAssets === html) {
    throw new Error('No assets were inlined; check the asset tags in src/index.html');
  }

  const output = await minify(withAssets, {
    collapseWhitespace: true,
    removeComments: true,
    removeRedundantAttributes: true,
    removeScriptTypeAttributes: true,
    removeStyleLinkTypeAttributes: true,
    useShortDoctype: true,
    minifyCSS: false,
    minifyJS: false
  });

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), output);

  for (const file of fs.readdirSync(publicDir)) {
    fs.copyFileSync(path.join(publicDir, file), path.join(outDir, file));
  }

  console.log(`Built dist/index.html (${Buffer.byteLength(output)} bytes)`);
}

build().catch(error => {
  console.error(error);
  process.exit(1);
});
