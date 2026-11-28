import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as sass from 'sass';
import CleanCSS from 'clean-css';
import uglify from 'uglify-js';
import { optimize } from 'svgo';
import { load } from 'cheerio';

const require = createRequire(import.meta.url);
const pkg = require('../package.json');

const svgoConfig = {
  plugins: [
    {
      name: 'preset-default',
      params: {
        overrides: {
          removePrefixedAttributes: {
            type: 'perItem',
            fn: (item) => {
              item.eachAttr((attr) => {
                if (attr.prefix && attr.local) {
                  item.removeAttr(attr.name);
                }
              });
            }
          },
          removeAttrs: {
            attrs: '(xmlns)'
          }
        }
      }
    }
  ]
};

const presentationAttributes = new Set([
  'style', 'alignment-baseline', 'baseline-shift', 'clip', 'clip-path',
  'clip-rule', 'color', 'color-interpolation', 'color-interpolation-filters',
  'color-profile', 'color-rendering', 'cursor', 'd', 'direction', 'display',
  'dominant-baseline', 'enable-background', 'fill', 'fill-opacity', 'fill-rule',
  'filter', 'flood-color', 'flood-opacity', 'font-family', 'font-size',
  'font-size-adjust', 'font-stretch', 'font-style', 'font-variant',
  'font-weight', 'glyph-orientation-horizontal', 'glyph-orientation-vertical',
  'image-rendering', 'kerning', 'letter-spacing', 'lighting-color',
  'marker-end', 'marker-mid', 'marker-start', 'mask', 'opacity', 'overflow',
  'pointer-events', 'shape-rendering', 'solid-color', 'solid-opacity',
  'stop-color', 'stop-opacity', 'stroke', 'stroke-dasharray',
  'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit',
  'stroke-opacity', 'stroke-width', 'text-anchor', 'text-decoration',
  'text-rendering', 'transform', 'unicode-bidi', 'vector-effect', 'visibility',
  'word-spacing', 'writing-mode'
]);

const byName = (a, b) => a.name.localeCompare(b.name);

function walkFiles(dir, baseDir = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort(byName)) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(baseDir, full);
    results.push({ full, rel, isDir: entry.isDirectory() });
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, baseDir));
    }
  }
  return results;
}

function copyFile(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

function listFiles(dir, extension) {
  return fs.readdirSync(dir).filter((name) => name.endsWith(extension)).sort();
}

function clean() {
  fs.rmSync('dist', { recursive: true, force: true });
  fs.mkdirSync('dist', { recursive: true });
}

function copy() {
  for (const entry of walkFiles('src')) {
    if (!entry.isDir && entry.rel.endsWith('.html')) {
      copyFile(entry.full, path.join('dist', entry.rel));
    }
  }
  copyFile('src/manifest.json', 'dist/manifest.json');
  copyFile('src/favicon.ico', 'dist/favicon.ico');
  if (fs.existsSync('src/fonts')) {
    for (const entry of fs.readdirSync('src/fonts', { withFileTypes: true }).sort(byName)) {
      if (entry.isFile()) {
        copyFile(path.join('src/fonts', entry.name), path.join('dist/fonts', entry.name));
      }
    }
  }
}

function styles() {
  const banner = [
    '/*!',
    ` * ${pkg.name} - ${pkg.description}`,
    ` * @version v${pkg.version}`,
    ` * @link ${pkg.homepage}`,
    '*/',
    ''
  ].join('\n');
  const cssPath = path.resolve('src/css/core.css');
  const compiled = sass.compile('src/css/core.scss');
  const minified = new CleanCSS({ rebaseTo: path.dirname(cssPath) }).minify({
    [cssPath]: { styles: compiled.css }
  });
  if (minified.errors.length > 0) {
    throw new Error(minified.errors.join(' '));
  }
  fs.mkdirSync('dist/css', { recursive: true });
  fs.writeFileSync('dist/css/style.min.css', banner + minified.styles);
}

function icons() {
  fs.mkdirSync('dist/icons', { recursive: true });
  fs.mkdirSync('dist/img', { recursive: true });

  const $ = load(
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">' +
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><defs/></svg>',
    { xmlMode: true }
  );
  const $combinedSvg = $('svg');
  const $combinedDefs = $('defs');
  const namespaces = {};

  for (const name of listFiles('src/icons', '.svg')) {
    const { data } = optimize(fs.readFileSync(path.join('src/icons', name), 'utf8'), svgoConfig);
    fs.writeFileSync(path.join('dist/icons', name), data);

    const $svg = load(data, { xmlMode: true })('svg');
    if ($svg.length === 0) continue;

    const $symbol = $('<symbol/>');
    $symbol.attr('id', path.basename(name, '.svg'));
    const viewBox = $svg.attr('viewBox');
    if (viewBox) $symbol.attr('viewBox', viewBox);
    const preserveAspectRatio = $svg.attr('preserveAspectRatio');
    if (preserveAspectRatio) $symbol.attr('preserveAspectRatio', preserveAspectRatio);

    for (const [attrName, value] of Object.entries($svg[0].attribs)) {
      if (/xmlns:.+/.test(attrName) && namespaces[attrName] === undefined) {
        namespaces[attrName] = value;
      }
    }

    const $defs = $svg.find('defs');
    if ($defs.length > 0) {
      $combinedDefs.append($defs.contents());
      $defs.remove();
    }

    let $groupWrap = null;
    for (const [attrName, value] of Object.entries($svg.attr())) {
      if (!presentationAttributes.has(attrName)) continue;
      if (!$groupWrap) $groupWrap = $('<g/>');
      $groupWrap.attr(attrName, value);
    }
    if ($groupWrap) {
      $groupWrap.append($svg.contents());
      $symbol.append($groupWrap);
    } else {
      $symbol.append($svg.contents());
    }
    $combinedSvg.append($symbol);
  }

  if ($combinedDefs.contents().length === 0) {
    $combinedDefs.remove();
  }
  for (const [nsName, value] of Object.entries(namespaces)) {
    $combinedSvg.attr(nsName, value);
  }
  fs.writeFileSync('dist/img/icons.svg', $.xml());
}

function appIcons() {
  for (const entry of walkFiles('src/img/icons')) {
    const dest = path.join('dist/img/icons', entry.rel);
    if (entry.isDir) {
      fs.mkdirSync(dest, { recursive: true });
    } else {
      copyFile(entry.full, dest);
    }
  }
}

function svgs() {
  for (const entry of walkFiles('src/img')) {
    const dest = path.join('dist/img', entry.rel);
    if (entry.isDir) {
      fs.mkdirSync(dest, { recursive: true });
    } else if (entry.rel.endsWith('.svg')) {
      const { data } = optimize(fs.readFileSync(entry.full, 'utf8'), svgoConfig);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, data);
    }
  }
}

function images() {
  for (const entry of fs.readdirSync('src/img', { withFileTypes: true }).sort(byName)) {
    const dest = path.join('dist/img', entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(dest, { recursive: true });
    } else if (!entry.name.endsWith('.svg')) {
      copyFile(path.join('src/img', entry.name), dest);
    }
  }
}

function compress() {
  fs.mkdirSync('dist/js', { recursive: true });
  for (const name of listFiles('src/js', '.js')) {
    const raw = fs.readFileSync(path.join('src/js', name), 'utf8');
    const result = uglify.minify({ [name]: raw }, { mangle: false, output: {} });
    if (result.error) throw result.error;
    fs.writeFileSync(path.join('dist/js', name), result.code);
  }
}

clean();
copy();
styles();
icons();
appIcons();
svgs();
images();
compress();
