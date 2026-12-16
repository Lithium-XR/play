import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const site = process.argv[2];
const root = new URL('https://lithium-xr.github.io/play/');
const languages = ['en', 'uk', 'ru', 'fr', 'de'];
const pages = ['', ...languages];
const url = code => new URL(code ? code + '/' : './', root);
const alternate = pages.map(code =>
    `<link rel="alternate" hreflang="${code || 'x-default'}" href="${url(code)}">`).join('\n    ');
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const template = readFileSync(join(site, 'index.html'), 'utf8');

// Keep browser caches from mixing the new markup and old launcher modules.
const versioned = file => {
    const hash = createHash('sha256').update(readFileSync(join(site, file))).digest('hex');
    return './' + file + '?v=' + hash.slice(0, 12);
};
const modules = ['locale.js', 'local-game.js', ...languages.map(code => 'locales/' + code + '.js')];
const imports = Object.fromEntries(modules.map(file => ['./' + file, versioned(file)]));
const css = versioned('launcher.css');

// Source the published HTML and the interactive launcher from the same translations.
for (const code of pages) {
    const language = code || 'en';
    const source = readFileSync(join(site, 'locales', language + '.js'), 'utf8');
    const { default: ui } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
    const title = escape(ui.title + ' — Lithium@WASM');
    const description = escape(ui.description);
    const preview = new URL('preview.jpg', root);
    const metadata = `<title>${title}</title>
    <meta name="description" content="${description}">
    <link rel="canonical" href="${url(code)}">
    ${alternate}
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Lithium@WASM">
    <meta property="og:url" content="${url(code)}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:image" content="${preview}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="Lithium@WASM · S.T.A.L.K.E.R.">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">
    <meta name="twitter:image" content="${preview}">`;
    const html = template
        .replace('<html lang="en">', `<html lang="${language}" data-locale="${code}" data-local-game>`)
        .replace('<meta charset="utf-8">', `<meta charset="utf-8">\n    <base href="${root.pathname}">\n    <script type="importmap">${JSON.stringify({ imports })}</script>`)
        .replace('href="locale.js"', `href="${imports['./locale.js']}"`)
        .replace('href="launcher.css"', `href="${css}"`)
        .replace('<output>', `<noscript><style>main output { display: none }</style>${escape(ui.noScript)}</noscript>\n            <output>`)
        .replace('<title>Lithium@WASM</title>', () => metadata)
        .replaceAll('href="#', `href="${url(code).pathname}#`)
        .replace('<div id="home" hidden>', '<div id="home">')
        .replace('<summary></summary>', `<summary><span class="flag" lang="${language}">${language === 'uk' ? 'UA' : language.toUpperCase()}</span></summary>`)
        .replace(/data-i18n="(\w+)"><\//g, (match, key) => {
            if (typeof ui[key] !== 'string') throw new Error(language + ': missing ' + key);
            return `data-i18n="${key}">${ui[key]}</`;
        })
        .replace(/data-label="(\w+)"/g, (match, key) => `${match} aria-label="${escape(ui[key])}"`)
        .replace(/(<dl id="faq-(\w+)"[^>]*>)<\/dl>/g, (_, start, topic) =>
            start + ui.faq[topic].map(([q, a]) => `<dt>${escape(q)}</dt><dd>${a}</dd>`).join('\n') + '</dl>');
    if (!html.includes('data-local-game') || !html.includes('<dt>') || !html.includes(alternate))
        throw new Error('Unexpected launcher template');
    mkdirSync(join(site, code), { recursive: true });
    writeFileSync(join(site, code, 'index.html'), html);
}

copyFileSync(new URL('./preview.jpg', import.meta.url), join(site, 'preview.jpg'));
writeFileSync(join(site, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(code => `  <url><loc>${url(code)}</loc></url>`).join('\n')}
</urlset>
`);
