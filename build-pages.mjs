import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import profileText from './profile-text.mjs';

const site = process.argv[2];
const root = new URL(process.env.PAGES_URL || 'https://lithium-xr.github.io/play/');
if (root.protocol === 'http:') root.protocol = 'https:';
if (!['https://lithium-xr.github.io/play/', 'https://play.lithiumengine.org/'].includes(root.href))
    throw new Error('Unexpected Pages URL: ' + root);
const pageText = {
    en: {
        errorLog: 'Error log',
        copyLog: 'Copy log',
        logCopied: 'Log copied',
        copyManually: 'The log is selected. Press Ctrl+C or ⌘C to copy it.',
        reactorAlt: 'Lithium — a reactor in the rain',
        shadowAlt: 'The Chornobyl nuclear power plant at sunset',
        skyAlt: 'A wooden walkway and watchtower in the Great Swamps',
        callAlt: 'A helicopter over Pripyat with the Ferris wheel in the distance',
        description: 'Play S.T.A.L.K.E.R. in your browser with Lithium and WebGPU. Use your PC installation of Shadow of Chernobyl, Clear Sky or Call of Pripyat.',
        overview: 'You only need one of these games installed. Lithium is a fan-made C# port of the X-Ray engine that runs on your PC using WebAssembly and WebGPU.',
    },
    uk: {
        errorLog: 'Журнал помилок',
        copyLog: 'Скопіювати журнал',
        logCopied: 'Журнал скопійовано',
        copyManually: 'Текст виділено. Натисни Ctrl+C або ⌘C, щоб скопіювати його.',
        reactorAlt: 'Lithium — реактор під дощем',
        shadowAlt: 'Чорнобильська АЕС на заході сонця',
        skyAlt: 'Дерев’яна кладка й оглядова вежа на Болотах',
        callAlt: 'Гелікоптер над Прип’яттю, вдалині видно оглядове колесо',
        description: 'Грайте в S.T.A.L.K.E.R. у браузері з WebGPU. Виберіть у Lithium папку встановленої на ПК гри «Тінь Чорнобиля», «Чисте небо» або «Поклик Прип’яті».',
        overview: 'Достатньо встановити одну з трьох ігор. Lithium — фанатський порт рушія X-Ray на C#. Гра працює на вашому ПК завдяки WebAssembly і WebGPU.',
    },
    ru: {
        errorLog: 'Лог ошибки',
        copyLog: 'Скопировать лог',
        logCopied: 'Лог скопирован',
        copyManually: 'Текст выделен. Нажми Ctrl+C или ⌘C, чтобы скопировать его.',
        reactorAlt: 'Lithium — реактор под дождём',
        shadowAlt: 'Чернобыльская АЭС на закате',
        skyAlt: 'Деревянные мостки и сторожевая вышка на Болотах',
        callAlt: 'Вертолёт над Припятью, вдали видно колесо обозрения',
        description: 'Играйте в S.T.A.L.K.E.R. в браузере с WebGPU. Выберите в Lithium папку установленной на ПК игры «Тень Чернобыля», «Чистое небо» или «Зов Припяти».',
        overview: 'Достаточно установить одну из трёх игр. Lithium — фанатский порт движка X-Ray на C#. Игра работает на вашем ПК благодаря WebAssembly и WebGPU.',
    },
    fr: {
        errorLog: 'Journal des erreurs',
        copyLog: 'Copier le journal',
        logCopied: 'Journal copié',
        copyManually: 'Le texte est sélectionné. Appuie sur Ctrl+C ou ⌘C pour le copier.',
        reactorAlt: 'Lithium — un réacteur sous la pluie',
        shadowAlt: 'La centrale nucléaire de Tchernobyl au coucher du soleil',
        skyAlt: 'Une passerelle en bois et une tour de guet dans les marais',
        callAlt: 'Un hélicoptère survole Pripiat, avec la grande roue au loin',
        description: 'Jouez à S.T.A.L.K.E.R. dans votre navigateur avec Lithium et WebGPU. Utilisez les fichiers PC de Shadow of Chernobyl, Clear Sky ou Call of Pripyat.',
        overview: 'Il suffit d’installer un seul des trois jeux. Lithium est un portage du moteur X-Ray en C# réalisé par des fans. Le jeu tourne sur votre PC grâce à WebAssembly et WebGPU.',
    },
    de: {
        errorLog: 'Fehlerprotokoll',
        copyLog: 'Protokoll kopieren',
        logCopied: 'Protokoll kopiert',
        copyManually: 'Der Text ist ausgewählt. Drücke Strg+C oder ⌘C zum Kopieren.',
        reactorAlt: 'Lithium — ein Reaktor im Regen',
        shadowAlt: 'Das Kernkraftwerk Tschernobyl bei Sonnenuntergang',
        skyAlt: 'Ein Holzsteg und ein Wachturm in den Sümpfen',
        callAlt: 'Ein Hubschrauber über Prypjat, im Hintergrund das Riesenrad',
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

// Pre-sized files are keyed by the release artwork, never by the engine build number.
// A later release with new artwork retains its own HTML and CSS for that image.
function imageDirectory(source) {
    if (!existsSync(join(site, source))) return;
    const path = 'images/' + fingerprint(source);
    const dir = new URL('./' + path, import.meta.url);
    if (!existsSync(dir)) return;
    cpSync(dir, join(site, path), { recursive: true });
    return path;
}

const stylesheet = join(site, 'launcher.css');
let styles = readFileSync(stylesheet, 'utf8');
let template = readFileSync(join(site, 'index.html'), 'utf8');
if (root.hostname === 'play.lithiumengine.org') {
    const verification = '<meta name="google-site-verification" content="CIsqxi_0C2asb1y_caPD3JQthIi5eQA18bEo2JfRwFM" />';
    if (!template.includes(verification))
        template = template.replace('</head>', '    ' + verification + '\n</head>');
}
const icon = imageDirectory('Resources/icon.png');
if (icon) {
    template = template.replace('href="Resources/icon.png"', `href="${icon}/favicon-48.png" sizes="48x48"`)
        .replaceAll('src="Resources/icon.png"', `src="${icon}/lithium-96.webp"`);
}

// The game's file list still points to Resources/splash.png.
const splash = 'Resources/splash.png';
const webp = `splash-${fingerprint(splash)}.webp`;
const artwork = new URL('./' + webp, import.meta.url);
const reactor = imageDirectory(splash);
if (reactor && existsSync(artwork)) {
    copyFileSync(artwork, join(site, webp));
    const small = `${reactor}/reactor-800.webp`;
    const medium = `${reactor}/reactor-1200.webp`;
    template = template.replace(/<img src="Resources\/splash\.png"[^>]*>/, `<picture>
                <source media="(max-width: 500px)" srcset="${small}">
                <img src="${webp}" srcset="${small} 800w, ${medium} 1200w, ${webp} 1719w"
                     sizes="(max-width: 1620px) 100vw, 1620px" data-alt="reactorAlt" width="1719" height="915" fetchpriority="high">
            </picture>`);
    styles = styles.replace('url(Resources/splash.png)', 'var(--reactor)') + `
:root { --reactor: url(${webp}); }
@media (max-width: 1200px) { :root { --reactor: image-set(url(${medium}) 1x, url(${webp}) 2x); } }
@media (max-width: 800px) { :root { --reactor: image-set(url(${small}) 1x, url(${medium}) 1.5x, url(${webp}) 2x); } }
@media (max-width: 500px) { :root { --reactor: url(${small}); } }
`;
}

const cards = imageDirectory('trilogy.webp');
if (cards) {
    const games = {
        ShadowOfChernobyl: ['shadow-of-chernobyl', 'shadowAlt'],
        ClearSky: ['clear-sky', 'skyAlt'],
        CallOfPripyat: ['call-of-pripyat', 'callAlt'],
    };
    for (const [key, [name, alt]] of Object.entries(games)) {
        const path = cards + '/' + name;
        const caption = new RegExp(`<li>(<time>\\d{4}</time><span data-i18n="${key}">)`);
        template = template.replace(caption, `<li><picture>
                    <source media="(max-width: 500px)" srcset="${path}-510.webp 510w, ${path}-798.webp 798w" sizes="90.6vw">
                    <img src="${path}-1254.webp" srcset="${path}-510.webp 510w, ${path}-798.webp 798w, ${path}-1254.webp 1254w"
                         sizes="(max-width: 670px) 90.6vw, (max-width: 850px) and (orientation: portrait) 90.6vw, (max-width: 850px) 41vw, (max-width: 1620px) 29.2vw, 474px"
                         width="1254" height="414" data-alt="${alt}">
                </picture>$1`);
    }
    // Keep the original overlays above the artwork and the captions above both.
    styles = styles
        .replace(/    box-shadow: inset 0 0 0 1px #d1e8ee38;[^}]*?url\(trilogy\.webp\)[^;]+;/,
            '    position: relative;\n    isolation: isolate;\n    overflow: hidden;')
        .replace(/\.games li:nth-child\([23]\) \{ --y: [^}]*\}\n/g, '')
        .replaceAll('background-size: auto, auto, 140% 303%;', '--image-width: 140%;')
        .replaceAll('background-size: auto, auto, 100% 303%;', '--image-width: 100%;') + `
.games picture { position: absolute; inset: 0; z-index: -1; }
.games picture img { position: absolute; left: 50%; transform: translateX(-50%); width: var(--image-width, 100%); height: 100%; }
.games picture::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 4px;
    box-shadow: inset 0 0 0 1px #d1e8ee38;
    background: linear-gradient(90deg, #080d10bd, transparent 90%), linear-gradient(0deg, #070c10cd, transparent 84%);
}
`;
    if (styles.includes('url(trilogy.webp)') || template.match(/<li><picture>/g)?.length !== 3)
        throw new Error('Unexpected game card markup or sprite styles');
}
styles += `
#error-panel {
    width: min(100%, 740px);
    margin: 14px 0 0;
    padding: 16px;
    background: #0a1012f5;
    border: 1px solid #91a4a747;
    border-radius: 4px;
}
#error-panel label { color: #ffce99; font-weight: 650; cursor: text; }
#error-log {
    display: block;
    width: 100%;
    margin: 10px 0 14px;
    padding: 10px;
    resize: vertical;
    background: #05090a;
    border: 1px solid var(--line);
    color: #dce4e3;
    font: 13px/1.5 monospace;
    overflow-wrap: anywhere;
}
#error-panel div { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 16px; }
#copy-log { background: var(--accent); color: #08191a; border-radius: 3px; padding: 10px 16px; font-weight: 700; }
#copy-log:hover { background: #99f7fa; }
#copy-result { font-size: 14px; }
main:has(#error-panel:not([hidden])) output { min-height: 0; color: #ffce99; }
`;
// Keep launcher controls outside #launcher. The release uses its first button as Play.
const gamePath = join(site, 'local-game.js');
const game = readFileSync(gamePath, 'utf8');
if (!game.includes('function prefersFullscreen(folder)') || !game.includes("db.transaction('savedgames'"))
    throw new Error('Check the release profile format before publishing');
writeFileSync(gamePath, game + '\nexport { prefersFullscreen };\n');
for (const file of ['profiles.js', 'profile-ui.js'])
    copyFileSync(new URL(file, import.meta.url), join(site, file));
styles += readFileSync(new URL('profile.css', import.meta.url), 'utf8');
const dialog = readFileSync(new URL('profile.html', import.meta.url), 'utf8');
template = template
    .replace('    <dialog id="help"', () => dialog + '    <dialog id="help"')
    .replace('            <button id="retry"', `            <div id="profile-actions" data-nosnippet>
                <button type="button" id="manage-profiles" aria-haspopup="dialog">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h12l5 5v13H3V3h1m3 0v6h9V3M7 21v-8h10v8"/></svg>
                    <span data-i18n="manageProfiles"></span>
                </button>
                <button type="button" hidden id="transfer-profile" aria-haspopup="dialog" data-i18n="transferProfile"></button>
            </div>
            <button id="retry"`)
    .replace('        localizeLauncher();', "        document.querySelector('base').href = document.baseURI;\n        localizeLauncher();\n        import('./profile-ui.js').catch(console.error);");
if (!template.includes('id="profiles"') || !template.includes('id="manage-profiles"') ||
    !template.includes("import('./profile-ui.js')")) throw new Error('Unexpected profile controls');

writeFileSync(stylesheet, styles);

// Preserve the device retry, console-only fallback and the normal game shutdown paths.
const errorScript = readFileSync(new URL('./error-log.js', import.meta.url), 'utf8');
template = template
    .replace('<button id="retry"', `<section id="error-panel" hidden data-nosnippet>
                <label for="error-log" data-i18n="errorLog"></label>
                <textarea id="error-log" readonly rows="7" spellcheck="false"></textarea>
                <div>
                    <button type="button" id="copy-log" data-i18n="copyLog"></button>
                    <span id="copy-result" role="status"></span>
                </div>
            </section>
            <button id="retry"`)
    .replace('let gpu, closeProfile, build, controls;', match => match + '\n' + errorScript)
    .replace('.withModuleConfig({ canvas })', '.withModuleConfig({ canvas, print, printErr })')
    .replace(/console\.warn\(graphics(?:Log)?, error\);/, 'graphicsError = error;\n                $&')
    .replace(/^ +console\.info\((?:status\.textContent|graphicsLog .*)\);/m, '$&\n            if (graphicsError) reportError(graphicsError);')
    .replace(/^( +)status\.textContent = (?:errorText\(error\)|error\.message \|\| String\(error\));/gm, '$&\n$1reportError(error);')
    .replace('function showOffline(reason) {', 'function showOffline(reason, error = reason) {')
    .replace('showOffline(error.message);', 'showOffline(error.message, error);')
    .replace('retry.hidden = false;', 'reportError(error);\n                    retry.hidden = false;')
    .replace('retry.hidden = true;', 'errorPanel.hidden = true;\n                    retry.hidden = true;');

if (!template.includes('id="error-panel"') || !template.includes(errorScript) ||
    !template.includes('canvas, print, printErr') || !template.includes('graphicsError = error;') ||
    !template.includes('if (graphicsError) reportError(graphicsError);') ||
    template.match(/reportError\(error\);/g)?.length !== 3)
    throw new Error('Unexpected launcher error handling');

template = template
    .replace('href="https://github.com/Lithium-XR/lithium"', 'href="https://github.com/Lithium-XR/play"')
    .replaceAll(/href="https:\/\/discord\.gg\/[\w-]+"/g, 'href="https://discord.gg/ZKmG8PxVsq"')
    .replace('<div class="disclaimer">', '<div class="disclaimer" data-nosnippet>')
    .replace(/(<section class="games"[^>]*>[\s\S]*?<\/ul>)/,
        '$1\n            <p data-i18n="overview"></p>');

if (!template.includes('href="https://github.com/Lithium-XR/play"') ||
    !template.includes('class="disclaimer" data-nosnippet') || !template.includes('data-i18n="overview"'))
    throw new Error('Unexpected launcher links, disclaimer or games section');

// Merge Pages copy before fingerprinting so switching language uses the same text as the static HTML.
const cacheFaq = {
    en: ['What happens if I clear site data?',
        'Will I lose my saves if I clear the browser cache?',
        'Clearing only cached images and files keeps your saves and settings intact. Deleting <b>site data</b> erases both. To keep your progress, play in a regular browser window outside private browsing mode.'],
    uk: ['А якщо я очищу дані сайту?',
        'Якщо я очищу кеш браузера, збереження зникнуть?',
        'Якщо очистиш лише кеш зображень і файлів, збереження й налаштування залишаться. Якщо видалиш <b>дані сайту</b>, втратиш і те, й інше. Щоб зберегти прогрес, грай у звичайному вікні без режиму інкогніто.'],
    ru: ['А если я очищу данные сайта?',
        'Если я почищу кэш браузера, сейвы пропадут?',
        'Если очистишь только кэш изображений и файлов, сейвы и настройки останутся. Если удалишь <b>данные сайта</b>, потеряешь и то и другое. Чтобы сохранить прогресс, играй в обычном окне без режима инкогнито.'],
    fr: ['Et si j’efface les données du site ?',
        'Si je vide le cache du navigateur, je perds mes sauvegardes ?',
        'Si tu effaces uniquement les images et fichiers en cache, tes sauvegardes et tes réglages restent intacts. Supprimer les <b>données du site</b> efface les deux. Pour conserver ta progression, joue dans une fenêtre normale, hors navigation privée.'],
    de: ['Was passiert, wenn ich die Websitedaten lösche?',
        'Verliere ich meine Spielstände, wenn ich den Browsercache leere?',
        'Wenn du nur Bilder und Dateien im Cache löschst, bleiben deine Spielstände und Einstellungen erhalten. Löschst du die <b>Websitedaten</b>, geht beides verloren. Spiele in einem normalen Browserfenster außerhalb des Inkognitomodus, damit dein Fortschritt erhalten bleibt.'],
};

const translations = {};
for (const language of languages) {
    const path = join(site, 'locales', language + '.js');
    const source = readFileSync(path, 'utf8');
    const { default: ui } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
    const [original, ...replacement] = cacheFaq[language];
    const index = ui.faq.saves.findIndex(([title]) => title === original);
    if (index !== -1) ui.faq.saves[index] = replacement;
    translations[language] = { ...ui, ...pageText[language], ...profileText[language] };
    writeFileSync(path, `export default ${JSON.stringify(translations[language], null, 2)};\n`);
}

// Update image descriptions on in-place language switches as well as on first load.
const localePath = join(site, 'locale.js');
const locale = readFileSync(localePath, 'utf8');
const render = 'document.documentElement.lang = language;';
if (!locale.includes(render)) throw new Error('Unexpected launcher language switch');
writeFileSync(localePath, locale.replace(render, `${render}
        for (const image of document.querySelectorAll('img[data-alt]'))
            image.alt = ui[image.dataset.alt];`));

// Keep browser caches from mixing the new markup and old launcher modules.
const versioned = file => './' + file + '?v=' + fingerprint(file);
const modules = ['locale.js', 'profiles.js', 'profile-ui.js', 'local-game.js', ...languages.map(code => 'locales/' + code + '.js')];
const imports = Object.fromEntries(modules.map(file => ['./' + file, versioned(file)]));
const css = versioned('launcher.css');

// The input module can change independently of the .NET resource hash.
template = template.replace("'./game-input.js?v=' + version", () => JSON.stringify(versioned('game-input.js')));

// Preload the selected dictionary alongside the English fallback and the folder picker.
// On the automatic page reuse the release's localStorage and navigator preference rules.
const selection = locale.match(/const supported = [\s\S]*?(?=export let language =)/)?.[0];
function preload(code) {
    const files = ['locale.js', 'local-game.js', 'locales/en.js'];
    if (code && code !== 'en') files.push(`locales/${code}.js`);
    const links = files.map(file => `<link rel="modulepreload" href="${imports['./' + file]}">`).join('\n    ');
    if (code || !selection) return links;
    return `${links}
    <script>
    (() => {
${selection}
        const next = choice || preferred;
        if (next === 'en') return;
        const link = document.createElement('link');
        link.rel = 'modulepreload';
        link.href = JSON.parse(document.querySelector('script[type=importmap]').textContent).imports['./locales/' + next + '.js'];
        document.head.append(link);
    })();
    </script>`;
}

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
        .replace('<meta charset="utf-8">', `<meta charset="utf-8">\n    <base href="${code ? '../' : './'}">\n    <script type="importmap">${JSON.stringify({ imports })}</script>`)
        .replace('<link rel="modulepreload" href="locale.js">', () => preload(code))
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
        .replace(/data-alt="(\w+)"/g, (match, key) => `${match} alt="${escape(ui[key])}"`)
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

if (root.pathname === '/') {
    writeFileSync(join(site, 'robots.txt'), `User-agent: *
Allow: /
Sitemap: ${root}sitemap.xml
`);
}
