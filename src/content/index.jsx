import { findAllPosts, debounce, isPostProcessed, waitForFeedContainer } from '../utils/domHelper';
import { injectIcon, cleanupAllIcons, cleanupOrphans } from './injector';

console.log('InsightAI: Content script loaded on LinkedIn');

const CONFIG = {
    DEBOUNCE_MS: 300,
    ORPHAN_CLEANUP_INTERVAL: 30000,
    OBSERVER_OPTIONS: {
        childList: true,
        subtree: true
    }
};

let observer = null;
let orphanCleanupTimer = null;

function scanAndInjectPosts() {
    const posts = findAllPosts();
    let injectedCount = 0;
    let skippedCount = 0;

    posts.forEach((post) => {
        if (!isPostProcessed(post)) {
            if (injectIcon(post)) injectedCount++;
        } else {
            skippedCount++;
        }
    });

    if (injectedCount > 0) {
        console.log(`InsightAI: Injected ${injectedCount} new icon(s) (${skippedCount} already processed)`);
    }
}

const debouncedScan = debounce(scanAndInjectPosts, CONFIG.DEBOUNCE_MS);

function handleMutations(mutations) {
    let hasRelevantChanges = false;

    for (const mutation of mutations) {
        if (mutation.addedNodes.length > 0) {
            for (const node of mutation.addedNodes) {
                if (node.nodeType === Node.ELEMENT_NODE) {
                    hasRelevantChanges = true;
                    break;
                }
            }
        }
        if (hasRelevantChanges) break;
    }

    if (hasRelevantChanges) debouncedScan();
}

function initializeObserver(feedContainer) {
    if (observer) observer.disconnect();

    observer = new MutationObserver(handleMutations);
    observer.observe(feedContainer, CONFIG.OBSERVER_OPTIONS);

    console.log('InsightAI: MutationObserver initialized on feed container');
}

// LinkedIn virtualizes its feed — posts scroll out of view and get removed from DOM,
// leaving orphaned React roots that need periodic cleanup.
function startOrphanCleanup() {
    if (orphanCleanupTimer) clearInterval(orphanCleanupTimer);
    orphanCleanupTimer = setInterval(cleanupOrphans, CONFIG.ORPHAN_CLEANUP_INTERVAL);
}

async function init() {
    console.log('InsightAI: Initializing content script...');

    const feedContainer = await waitForFeedContainer();

    if (!feedContainer) {
        console.error('InsightAI: Could not find feed container. Extension will not activate.');
        return;
    }

    console.log('InsightAI: Feed container found, starting scan...');

    scanAndInjectPosts();
    initializeObserver(feedContainer);
    startOrphanCleanup();

    console.log('InsightAI: Content script initialization complete');
}

function cleanup() {
    if (observer) { observer.disconnect(); observer = null; }
    if (orphanCleanupTimer) { clearInterval(orphanCleanupTimer); orphanCleanupTimer = null; }
    cleanupAllIcons();
    console.log('InsightAI: Cleanup complete');
}

window.addEventListener('beforeunload', cleanup);

chrome.runtime?.onMessage?.addListener((message, sender, sendResponse) => {
    switch (message.type) {
        case 'RESCAN':
            scanAndInjectPosts();
            sendResponse({ status: 'RESCANNED' });
            break;
        case 'CLEANUP':
            cleanup();
            sendResponse({ status: 'CLEANED' });
            break;
        default:
            sendResponse({ status: 'UNKNOWN_MESSAGE' });
    }
    return true;
});

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
