const POST_SELECTORS = [
    'div.feed-shared-update-v2',
    'div[data-urn*="activity"]',
    'div[data-id*="urn:li:activity"]',
    'article[data-urn]',
    '.occludable-update',
    '[data-urn*="ugcPost"]'
].join(', ');

export function findAllPosts() {
    const posts = document.querySelectorAll(POST_SELECTORS);
    const seen = new Set();
    const unique = [];

    posts.forEach((post) => {
        if (!seen.has(post)) {
            seen.add(post);
            unique.push(post);
        }
    });

    return unique;
}

// SVG path snippets that identify LinkedIn's comment icon — stable across locales
const COMMENT_ICON_PATH_HINTS = [
    'M7 9h10v1H7z',
    'M7 11.5h10v1H7z',
    'M7 14h7v1H7z',
    'comment',
];

function hasCommentSvgIcon(button) {
    const svg = button.querySelector('svg');
    if (!svg) return false;

    const svgHTML = svg.innerHTML || '';
    return COMMENT_ICON_PATH_HINTS.some(hint => svgHTML.includes(hint));
}

export function findCommentButton(postContainer) {
    if (!postContainer) return null;

    // SVG icon detection — most reliable, locale-independent
    const allButtons = postContainer.querySelectorAll('button');
    for (const button of allButtons) {
        if (hasCommentSvgIcon(button)) return button;
    }

    // aria-label fallback (broadened for common locales)
    const ariaPatterns = [
        'button[aria-label*="Comment"]',
        'button[aria-label*="comment"]',
        'button[aria-label*="Komment"]',
        'button[aria-label*="Commenter"]',
        'button[aria-label*="Comentar"]',
        'button[aria-label*="コメント"]',
    ];

    for (const selector of ariaPatterns) {
        const btn = postContainer.querySelector(selector);
        if (btn) return btn;
    }

    // Text content fallback
    for (const button of allButtons) {
        const text = button.textContent?.trim().toLowerCase() || '';
        if (text === 'comment' || text === 'comments') return button;
    }

    // data attribute fallback
    const dataButton = postContainer.querySelector(
        '[data-control-name*="comment"], [data-id*="comment"]'
    );
    if (dataButton) return dataButton;

    return null;
}

export function isCommentBoxOpen(postContainer) {
    if (!postContainer) return false;

    const btn = findCommentButton(postContainer);
    if (btn?.getAttribute('aria-expanded') === 'true') return true;

    // Check for the native comment creation box (not existing comments)
    return !!postContainer.querySelector('.comments-comment-box, form.comments-comment-box__form');
}

export function closeNativeCommentBox(postContainer) {
    if (isCommentBoxOpen(postContainer)) {
        const btn = findCommentButton(postContainer);
        if (btn) {
            btn.click();
            console.log('InsightAI: Closed native comment box');
        }
    }
}

export function findActionBar(postContainer) {
    if (!postContainer) return null;

    // Structural detection: walk up from Comment button to find
    // the nearest container holding 3+ action buttons
    const commentButton = findCommentButton(postContainer);
    if (commentButton) {
        let ancestor = commentButton.parentElement;
        let depth = 0;

        while (ancestor && depth < 6) {
            const buttons = ancestor.querySelectorAll(':scope > * button, :scope > button');
            if (buttons.length >= 3) return ancestor;
            ancestor = ancestor.parentElement;
            depth++;
        }

        return commentButton.closest('[class*="social-action"]') ||
            commentButton.parentElement?.parentElement ||
            commentButton.parentElement;
    }

    return null;
}

const PROCESSED_ATTR = 'data-insight-ai-processed';

export function isPostProcessed(postElement) {
    return postElement?.getAttribute(PROCESSED_ATTR) === 'true';
}

export function markPostAsProcessed(postElement) {
    postElement?.setAttribute(PROCESSED_ATTR, 'true');
}

function isSeeMoreText(text) {
    if (!text) return false;
    if (
        text === 'more' ||
        text === '...more' ||
        text === '…more' ||
        text === 'see more' ||
        text === '...see more' ||
        text === '…see more'
    ) {
        return true;
    }
    return text.includes('more') && !text.includes('less');
}

const CONTENT_SELECTORS = [
    '.feed-shared-update-v2__description',
    '.feed-shared-text',
    '.update-components-text',
    '[data-test-id="main-feed-activity-card__commentary"]',
    '.break-words',
    '[class*="update-components-text"]',
    'div.feed-shared-inline-show-more-text'
];

function readContentText(postContainer) {
    for (const selector of CONTENT_SELECTORS) {
        const el = postContainer.querySelector(selector);
        if (el) return el.innerText?.trim() || el.textContent?.trim() || '';
    }
    return '';
}

function clickSeeMoreButton(postContainer) {
    if (!postContainer) return false;

    const seeMoreSelectors = [
        'button.feed-shared-inline-show-more-text__see-more-less-toggle',
        'button[aria-label*="see more"]',
        'button[aria-label*="See more"]',
        'button.see-more',
        '[class*="show-more-less-toggle"]',
        'span.feed-shared-inline-show-more-text__see-more-less-toggle',
        'a.feed-shared-inline-show-more-text__see-more-less-toggle',
        '[class*="see-more"]',
        '[class*="see_more"]',
        '[data-control-name="see_more"]'
    ];

    for (const selector of seeMoreSelectors) {
        const seeMoreEl = postContainer.querySelector(selector);
        if (seeMoreEl) {
            const text = seeMoreEl.textContent?.toLowerCase().trim() || '';
            if (isSeeMoreText(text)) {
                seeMoreEl.click();
                console.log('InsightAI: Clicked "more" via selector:', selector);
                return true;
            }
        }
    }

    // Text-walk fallback — scan all clickable elements
    const clickableElements = postContainer.querySelectorAll(
        'button, a, span[role="button"], span[tabindex], [role="link"]'
    );

    for (const el of clickableElements) {
        const text = el.textContent?.toLowerCase().trim() || '';
        if (isSeeMoreText(text) && el.offsetParent !== null) {
            el.click();
            console.log('InsightAI: Clicked "more" via text-walk fallback');
            return true;
        }
    }

    console.log('InsightAI: No "more" button found — post may already be fully expanded');
    return false;
}

// Polls until content length stabilizes after clicking "see more"
export async function expandSeeMore(postContainer) {
    if (!postContainer) return;

    const lengthBefore = readContentText(postContainer).length;
    const wasClicked = clickSeeMoreButton(postContainer);

    if (!wasClicked) return;

    const POLL_INTERVAL = 200;
    const MAX_WAIT = 3000;
    let elapsed = 0;
    let prevLength = lengthBefore;
    let stableCount = 0;

    while (elapsed < MAX_WAIT) {
        await new Promise((r) => setTimeout(r, POLL_INTERVAL));
        elapsed += POLL_INTERVAL;

        const currentLength = readContentText(postContainer).length;

        if (currentLength > lengthBefore && currentLength === prevLength) {
            stableCount++;
            if (stableCount >= 2) {
                console.log(`InsightAI: Content stabilized at ${currentLength} chars (waited ${elapsed}ms)`);
                return;
            }
        } else {
            stableCount = 0;
        }

        prevLength = currentLength;
    }

    console.log(`InsightAI: Timed out waiting for content (${prevLength} chars after ${MAX_WAIT}ms)`);
}

export function extractPostContent(postContainer, autoExpand = false) {
    if (!postContainer) return autoExpand ? Promise.resolve('') : '';

    if (autoExpand) {
        return expandSeeMore(postContainer).then(() => readContentText(postContainer));
    }

    return readContentText(postContainer);
}

export function extractAuthorName(postContainer) {
    if (!postContainer) return '';

    const authorSelectors = [
        '.feed-shared-actor__name',
        '.update-components-actor__name',
        '[data-test-id="main-feed-activity-card__entity-lockup"] span[aria-hidden="true"]',
        'span.feed-shared-actor__title',
        '[class*="update-components-actor"] span[aria-hidden="true"]'
    ];

    for (const selector of authorSelectors) {
        const authorEl = postContainer.querySelector(selector);
        if (authorEl) return authorEl.textContent?.trim() || '';
    }

    return '';
}

export function extractAuthorHeadline(postContainer) {
    if (!postContainer) return '';

    const headlineSelectors = [
        '.feed-shared-actor__description',
        '.update-components-actor__description',
        '.update-components-actor__subtitle',
        '[class*="actor__description"]',
        '[class*="actor__subtitle"]'
    ];

    for (const selector of headlineSelectors) {
        const headlineEl = postContainer.querySelector(selector);
        if (headlineEl) return headlineEl.textContent?.trim() || '';
    }

    return '';
}

export function extractPostTimestamp(postContainer) {
    if (!postContainer) return '';

    const timestampSelectors = [
        '.feed-shared-actor__sub-description',
        '.update-components-actor__sub-description',
        '[class*="actor__sub-description"]',
        'time',
        'a.app-aware-link span[aria-hidden="true"]'
    ];

    for (const selector of timestampSelectors) {
        const tsEl = postContainer.querySelector(selector);
        if (tsEl) {
            const text = tsEl.textContent?.trim() || '';
            if (text.length > 0 && text.length < 50) return text;
        }
    }

    return '';
}

export function extractPostUrl(postContainer) {
    if (!postContainer) return '';

    const timestampLink = postContainer.querySelector(
        'a.feed-shared-actor__sub-description, ' +
        'a[class*="actor__sub-description"], ' +
        'a[href*="/feed/update/"]'
    );
    if (timestampLink?.href) return timestampLink.href;

    // Build from data-urn attribute
    const urn = postContainer.getAttribute('data-urn') ||
        postContainer.getAttribute('data-id') ||
        postContainer.closest('[data-urn]')?.getAttribute('data-urn');
    if (urn) {
        const activityMatch = urn.match(/activity:(\d+)/);
        if (activityMatch) {
            return `https://www.linkedin.com/feed/update/urn:li:activity:${activityMatch[1]}/`;
        }
        return urn;
    }

    return '';
}

export function detectMediaType(postContainer) {
    if (!postContainer) return 'text';

    if (
        postContainer.querySelector('video') ||
        postContainer.querySelector('[class*="video-player"]') ||
        postContainer.querySelector('[data-urn*="video"]') ||
        postContainer.querySelector('[class*="native-video"]')
    ) return 'video';

    if (
        postContainer.querySelector('[class*="feed-shared-poll"]') ||
        postContainer.querySelector('[class*="update-components-poll"]')
    ) return 'poll';

    if (
        postContainer.querySelector('[class*="document-player"]') ||
        postContainer.querySelector('[class*="feed-shared-document"]') ||
        postContainer.querySelector('[class*="carousel"]')
    ) return 'document';

    if (
        postContainer.querySelector('[class*="article-card"]') ||
        postContainer.querySelector('[class*="feed-shared-article"]') ||
        postContainer.querySelector('[class*="update-components-article"]')
    ) return 'article';

    if (
        postContainer.querySelector('[class*="feed-shared-image"]') ||
        postContainer.querySelector('[class*="update-components-image"]') ||
        postContainer.querySelector('.feed-shared-image__container')
    ) return 'image';

    return 'text';
}

export function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

export function waitForFeedContainer(maxAttempts = 20, interval = 500) {
    return new Promise((resolve) => {
        let attempts = 0;

        const check = () => {
            const feed = document.querySelector('main') ||
                document.querySelector('[role="main"]') ||
                document.querySelector('.scaffold-layout__main');

            if (feed) { resolve(feed); return; }

            attempts++;
            if (attempts >= maxAttempts) {
                console.warn('InsightAI: Feed container not found after', maxAttempts, 'attempts. Falling back to document.body.');
                resolve(document.body);
                return;
            }

            setTimeout(check, interval);
        };

        check();
    });
}
