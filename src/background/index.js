console.log('InsightAI: Background service worker initialized');

chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        console.log('InsightAI: Extension installed successfully');
    } else if (details.reason === 'update') {
        console.log('InsightAI: Extension updated to version', chrome.runtime.getManifest().version);
    }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('InsightAI: Received message', message);

    switch (message.type) {
        case 'PING':
            sendResponse({ status: 'PONG' });
            break;
        default:
            sendResponse({ status: 'UNKNOWN_MESSAGE_TYPE' });
    }

    return true;
});
