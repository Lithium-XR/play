// Inlined in the launcher so even a failed runtime download can be reported.
const errorPanel = document.querySelector('#error-panel');
const errorLog = document.querySelector('#error-log');
const copyResult = document.querySelector('#copy-result');
let graphicsError;

// Keep a bounded tail of this runtime's output. Leave the browser console alone.
const recentLines = [];
function rememberLine(line) {
    if (recentLines.length === 32) recentLines.shift();
    recentLines.push(String(line).slice(-1024));
}
function print(line) {
    console.log(line);
    rememberLine(line);
}
function printErr(line) {
    console.error(line);
    rememberLine(line);
}

function describeError(error) {
    const message = error?.message || String(error);
    const stack = error?.stack;
    if (!stack) return message;
    // ManagedError may put its message below the managed frames.
    return stack.split('\n', 1)[0].includes(message) ? stack : message + '\n' + stack;
}

function reportError(error) {
    showCanvas(false);
    const lines = [build ? 'Lithium@WASM · ' + build : 'Lithium@WASM', describeError(error)];
    if (graphicsError && graphicsError !== error) lines.push(describeError(graphicsError));
    if (recentLines.length) lines.push('Last engine messages', recentLines.join('\n'));
    errorLog.value = lines.filter(Boolean).join('\n\n');
    copyResult.textContent = '';
    delete copyResult.dataset.i18n;
    errorPanel.hidden = false;
}

document.querySelector('#copy-log').onclick = async () => {
    let result;
    try {
        await navigator.clipboard.writeText(errorLog.value);
        result = 'logCopied';
    } catch {
        errorLog.focus();
        errorLog.select();
        result = 'copyManually';
    }
    copyResult.dataset.i18n = result;
    copyResult.textContent = ui[result];
};
