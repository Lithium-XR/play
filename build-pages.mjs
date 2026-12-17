import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const site = process.argv[2];
const root = new URL('https://lithium-xr.github.io/play/');
const pageText = {
    en: {
        description: 'Play S.T.A.L.K.E.R. in your browser with Lithium and WebGPU. Use your PC installation of Shadow of Chernobyl, Clear Sky or Call of Pripyat.',
        overview: 'You only need one of these games installed. Lithium is a fan-made C# port of the X-Ray engine that runs on your PC using WebAssembly and WebGPU.',
    },
    uk: {
        description: 'Грайте в S.T.A.L.K.E.R. у браузері з WebGPU. Виберіть у Lithium папку встановленої на ПК гри «Тінь Чорнобиля», «Чисте небо» або «Поклик Прип’яті».',
        overview: 'Достатньо встановити одну з трьох ігор. Lithium — фанатський порт рушія X-Ray на C#. Гра працює на вашому ПК завдяки WebAssembly і WebGPU.',
    },
    ru: {
        description: 'Играйте в S.T.A.L.K.E.R. в браузере с WebGPU. Выберите в Lithium папку установленной на ПК игры «Тень Чернобыля», «Чистое небо» или «Зов Припяти».',
        overview: 'Достаточно установить одну из трёх игр. Lithium — фанатский порт движка X-Ray на C#. Игра работает на вашем ПК благодаря WebAssembly и WebGPU.',
    },
    fr: {
        description: 'Jouez à S.T.A.L.K.E.R. dans votre navigateur avec Lithium et WebGPU. Utilisez les fichiers PC de Shadow of Chernobyl, Clear Sky ou Call of Pripyat.',
        overview: 'Il suffit d’installer un seul des trois jeux. Lithium est un portage du moteur X-Ray en C# réalisé par des fans. Le jeu tourne sur votre PC grâce à WebAssembly et WebGPU.',
    },
    de: {
        description: 'Spiele S.T.A.L.K.E.R. mit Lithium und WebGPU im Browser. Wähle den Installationsordner von Shadow of Chernobyl, Clear Sky oder Call of Pripyat auf deinem PC.',
        overview: 'Ein installiertes Spiel genügt. Lithium ist eine von Fans entwickelte C#-Portierung der X-Ray-Engine. Das Spiel läuft mit WebAssembly und WebGPU auf deinem PC.',
    },
};
const languages = Object.keys(pageText);
const pages = ['', ...languages];
const url = code => new URL(code ? code + '/' : './', root);
const alternate = pages.map(code =>
    `<link rel="alternate" hreflang="${code || 'x-default'}" href="${url(code)}">`).join('\n    ');
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fingerprint = file => createHash('sha256').update(readFileSync(join(site, file))).digest('hex').slice(0, 12);

// The engine still reads the original PNG. Only use a WebP made from this release's artwork.
const splash = 'Resources/splash.png';
const webp = `splash-${fingerprint(splash)}.webp`;
const artwork = new URL('./' + webp, import.meta.url);
const banner = existsSync(artwork) ? webp : splash;
if (banner === webp) {
    copyFileSync(artwork, join(site, webp));
    const stylesheet = join(site, 'launcher.css');
    writeFileSync(stylesheet, readFileSync(stylesheet, 'utf8').replace('url(Resources/splash.png)', `url(${webp})`));
}

const template = readFileSync(join(site, 'index.html'), 'utf8')
    .replace('src="Resources/splash.png"', `src="${banner}"`)
    .replace('href="https://github.com/Lithium-XR/lithium"', 'href="https://github.com/Lithium-XR/play"')
    .replace('<div class="disclaimer">', '<div class="disclaimer" data-nosnippet>')
    .replace(/(<section class="games"[^>]*>[\s\S]*?<\/ul>)/,
        '$1\n            <p data-i18n="overview"></p>');

if (!template.includes('href="https://github.com/Lithium-XR/play"') ||
    !template.includes('class="disclaimer" data-nosnippet') || !template.includes('data-i18n="overview"'))
    throw new Error('Unexpected launcher links, disclaimer or games section');

// Merge Pages copy before fingerprinting so switching language uses the same text as the static HTML.
const translations = {};
for (const language of languages) {
    const path = join(site, 'locales', language + '.js');
    const source = readFileSync(path, 'utf8');
    const { default: ui } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
    translations[language] = { ...ui, ...pageText[language] };
    writeFileSync(path, `export default ${JSON.stringify(translations[language], null, 2)};\n`);
}

// Keep browser caches from mixing the new markup and old launcher modules.
const versioned = file => './' + file + '?v=' + fingerprint(file);
const modules = ['locale.js', 'local-game.js', ...languages.map(code => 'locales/' + code + '.js')];
const imports = Object.fromEntries(modules.map(file => ['./' + file, versioned(file)]));
const css = versioned('launcher.css');

// Source the published HTML and the interactive launcher from the same translations.
for (const code of pages) {
    const language = code || 'en';
    const ui = translations[language];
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
        .replace('</head>', `    <style>
        .games p { margin: 16px 0 0; color: #c0c8c8; font-size: 14px; text-wrap: pretty; }
        @media (min-width: 851px) and (max-aspect-ratio: 5/3) {
            .games { padding-block: clamp(24px, 4vh, 48px) 16px; }
        }
    </style>
</head>`)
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
