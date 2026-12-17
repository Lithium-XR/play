import { prefersFullscreen } from './local-game.js';
import { profiles, backup, download, readBackup, restore } from './profiles.js';
import { ui, language } from './locale.js';

const dialog = document.querySelector('#profiles');
const picker = dialog.querySelector('select');
const result = dialog.querySelector('[role=status]');
const save = dialog.querySelector('#export-profile');
const load = dialog.querySelector('#import-profile');
const archive = dialog.querySelector('input');
const folderInput = document.querySelector('#launcher input[webkitdirectory]');
const migrate = document.querySelector('#transfer-profile');
const oldSite = 'https://lithium-xr.github.io';
const newSite = 'https://play.lithiumengine.org';
const selected = () => document.querySelector('.actions button').disabled ? '' :
    folderInput.files[0]?.webkitRelativePath.split('/')[0] || '';

function updateTransfer() {
    migrate.hidden = location.origin !== newSite || !selected();
}
document.querySelector('#launcher').addEventListener('change', updateTransfer);
updateTransfer();

async function list(current) {
    const folders = await profiles();
    if (current && !folders.includes(current)) folders.unshift(current);
    picker.replaceChildren(...folders.map(name => new Option(name, name)));
    if (current) picker.value = current;
    picker.hidden = save.hidden = !folders.length;
}

async function run(action) {
    if (dialog.hasAttribute('aria-busy')) return;
    if (!dialog.open) dialog.showModal();
    dialog.setAttribute('aria-busy', 'true');
    dialog.querySelector('fieldset').disabled = true;
    result.textContent = ui.working;
    try {
        result.textContent = await action();
    } catch (error) {
        console.error('Lithium profile transfer', error);
        result.textContent = ui.transferError;
    } finally {
        dialog.removeAttribute('aria-busy');
        dialog.querySelector('fieldset').disabled = false;
    }
}
dialog.oncancel = event => {
    if (dialog.hasAttribute('aria-busy')) event.preventDefault();
};

document.querySelector('#manage-profiles').onclick = () => run(async () => {
    await list(selected());
    return picker.hidden ? ui.emptyProfile : '';
});

save.onclick = () => run(async () => {
    const blob = await backup(picker.value);
    if (!blob) return ui.emptyProfile;
    download(picker.value, blob);
    return ui.exported;
});

async function importProfile(blob, folder) {
    const data = await readBackup(blob);
    if (folder && folder !== data.folder) throw new Error('Wrong profile');
    if (!folder && !confirm(ui.confirmProfile.replace('{folder}', () => data.folder))) return '';
    const skipped = await restore(data);
    if (selected() === data.folder) {
        const mode = document.querySelector('#display-mode');
        document.querySelector('#fullscreen').checked = !mode.hidden && prefersFullscreen(data.folder);
    }
    await list(data.folder);
    return (skipped ? ui.kept : ui.imported) + ' · ' + data.folder;
}

load.onclick = () => archive.click();
archive.onchange = () => {
    const file = archive.files[0];
    archive.value = '';
    if (file) run(() => importProfile(file));
};

// A top-level window can read the old origin's first-party storage after
// GitHub redirects /play/. Do not send the folder name in a URL or to a server.
function requestProfile(folder) {
    const popup = window.open(oldSite + '/saves/?lang=' + language + '#transfer', '_blank',
        'popup,width=520,height=500');
    if (!popup) return Promise.reject(new Error('Popup blocked'));
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => finish(null), 60000);
        const check = setInterval(() => { if (popup.closed) finish(null); }, 500);
        function finish(blob) {
            window.removeEventListener('message', receive);
            clearTimeout(timeout);
            clearInterval(check);
            popup.close();
            if (blob instanceof Blob || blob === false) resolve(blob);
            else reject(new Error('Profile transfer interrupted'));
        }
        function receive(event) {
            if (event.origin !== oldSite || event.source !== popup) return;
            if (event.data?.type === 'lithium-ready-v1')
                popup.postMessage({ type: 'lithium-export-v1', folder }, oldSite);
            if (event.data?.type === 'lithium-backup-v1') finish(event.data.blob);
        }
        window.addEventListener('message', receive);
    });
}

migrate.onclick = () => run(async () => {
    const folder = selected();
    if (!folder || location.origin !== newSite || window.top !== window) throw new Error('Invalid transfer');
    const blob = await requestProfile(folder);
    if (!blob) {
        await list(folder);
        return ui.emptyProfile;
    }
    return importProfile(blob, folder);
});
const recovery = dialog.querySelector('a');
recovery.hidden = location.origin !== newSite;
recovery.addEventListener('click', () => { recovery.search = '?lang=' + language; });
