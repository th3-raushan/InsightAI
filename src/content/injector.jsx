import React, { useState, useCallback, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import EngagementIcon from '../components/EngagementIcon';
import CommentPanel from '../components/CommentPanel';
import {
    findCommentButton,
    findActionBar,
    isPostProcessed,
    markPostAsProcessed,
    closeNativeCommentBox
} from '../utils/domHelper';
import { extractPostData } from '../services/postExtractor';

const reactRoots = new Map();
const panelRoots = new Map();

const CONTAINER_CLASS = 'insight-ai-container';
const PANEL_CONTAINER_CLASS = 'insight-ai-panel-container';

const SHADOW_STYLES = `
    .insight-ai-shadow-root {
        display: inline-flex;
        align-items: center;
        justify-content: center;
    }

    .engagement-icon-wrapper {
        display: flex;
        align-items: center;
        justify-content: center;
        min-width: 48px;
        height: 40px;
        cursor: pointer;
        border: none;
        background: transparent;
        // padding: 6px;
        border-radius: 4px;
        transition: background-color 167ms ease;
        position: relative;
    }

    .engagement-icon-wrapper:hover {
        background-color: rgba(0, 0, 0, 0.08);
    }

    .engagement-icon-wrapper:active {
        background-color: rgba(0, 0, 0, 0.12);
    }

    .engagement-icon-wrapper:focus {
        outline: none;
        box-shadow: 0 0 0 2px rgba(10, 102, 194, 0.25);
    }

    .engagement-icon-wrapper:focus-visible {
        box-shadow: 0 0 0 2px rgba(10, 102, 194, 0.4);
    }

    .engagement-icon {
        width: 30px;
        height: 30px;
        display: block;
        pointer-events: none;
        object-fit: contain;
    }

    .engagement-icon-wrapper::before {
        content: 'Get comment suggestions';
        position: absolute;
        bottom: calc(100% + 8px);
        left: 50%;
        transform: translateX(-50%);
        background-color: #dbeafe;
        color: #475569;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 12px;
        font-weight: 500;
        line-height: 1.4;
        padding: 6px 14px;
        border-radius: 8px;
        white-space: nowrap;
        pointer-events: none;
        opacity: 0;
        visibility: hidden;
        transition: opacity 200ms ease, visibility 200ms ease;
        z-index: 9999;
    }

    .engagement-icon-wrapper::after {
        content: '';
        position: absolute;
        bottom: calc(100% + 2px);
        left: 50%;
        transform: translateX(-50%);
        border-width: 6px;
        border-style: solid;
        border-color: #dbeafe transparent transparent transparent;
        pointer-events: none;
        opacity: 0;
        visibility: hidden;
        transition: opacity 200ms ease, visibility 200ms ease;
        z-index: 9999;
    }

    .engagement-icon-wrapper:hover::before,
    .engagement-icon-wrapper:hover::after {
        opacity: 1;
        visibility: visible;
    }

    .engagement-icon-wrapper.is-active {
        background-color: rgba(0, 0, 0, 0.08);
    }

    .engagement-icon-wrapper.is-loading {
        cursor: wait;
        opacity: 0.6;
    }

    .engagement-icon-wrapper.is-loading .engagement-icon {
        animation: pulse 1.5s ease-in-out infinite;
    }

    .engagement-icon-wrapper.is-panel-open {
        background-color: rgba(10, 102, 194, 0.1);
    }

    @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.4; }
    }
`;

function createShadowContainer() {
    const host = document.createElement('div');
    host.className = CONTAINER_CLASS;
    host.style.cssText = `
        display: inline-flex;
        align-items: center;
        justify-content: center;
        vertical-align: middle;
    `;

    const shadowRoot = host.attachShadow({ mode: 'open' });

    const styleSheet = document.createElement('style');
    styleSheet.textContent = SHADOW_STYLES;
    shadowRoot.appendChild(styleSheet);

    const container = document.createElement('div');
    container.className = 'insight-ai-shadow-root';
    shadowRoot.appendChild(container);

    return { host, container, shadowRoot };
}

function findInsertionPoint(actionBar, commentButton) {
    if (!actionBar) return null;

    // Walk up from the Comment button to find its wrapper at the action bar level
    let commentWrapper = commentButton;
    while (commentWrapper && commentWrapper.parentElement !== actionBar) {
        commentWrapper = commentWrapper.parentElement;
    }

    if (commentWrapper?.parentElement === actionBar) {
        return {
            parent: actionBar,
            referenceNode: commentWrapper.nextSibling
        };
    }

    return { parent: actionBar, referenceNode: null };
}

const PANEL_SHADOW_STYLES = `
    :host {
        display: block;
        width: 100%;
    }

    .insight-comment-panel {
        padding: 16px;
        border: 1px solid #E0E0E0;
        border-radius: 8px;
        background: #FFFFFF;
        animation: panelSlideIn 200ms ease-out;
        font-family: -apple-system, system-ui, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    }

    @keyframes panelSlideIn {
        from {
            opacity: 0;
            transform: translateY(-4px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    .insight-comment-panel__inner {
        display: flex;
        align-items: flex-start;
        gap: 8px;
    }

    .insight-comment-panel__avatar {
        flex-shrink: 0;
        padding-top: 2px;
    }

    .insight-comment-panel__avatar-circle {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background-color: #56687a;
        display: flex;
        align-items: center;
        justify-content: center;
        color: #fff;
        overflow: hidden;
    }

    .insight-comment-panel__avatar-circle svg {
        width: 20px;
        height: 20px;
    }

    .insight-comment-panel__avatar-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        border-radius: 50%;
    }

    .insight-comment-panel__input-wrapper {
        flex: 1;
        min-width: 0;
        border: 1px solid #E0E0E0;
        border-radius: 24px;
        transition: border-radius 200ms ease, border-color 200ms ease;
        overflow: hidden;
    }

    .insight-comment-panel__input-wrapper:focus-within {
        border-color: #0a66c2;
    }

    .insight-comment-panel__input-wrapper.is-expanded {
        border-radius: 8px;
    }

    .insight-comment-panel__input-row {
        display: flex;
        align-items: center;
    }

    .insight-comment-panel__input {
        display: block;
        flex: 1;
        min-width: 0;
        min-height: 22px;
        max-height: 200px;
        overflow-y: auto;
        padding: 12px 16px;
        font-family: -apple-system, system-ui, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        font-size: 14px;
        line-height: 1.5;
        color: #191919;
        outline: none;
        word-wrap: break-word;
        white-space: pre-wrap;
    }

    .insight-comment-panel__inline-icons {
        display: flex;
        align-items: center;
        gap: 2px;
        padding-right: 8px;
        flex-shrink: 0;
    }

    .insight-comment-panel__input:empty::before {
        content: attr(data-placeholder);
        color: rgba(0, 0, 0, 0.55);
        pointer-events: none;
    }

    .insight-comment-panel__actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 4px 4px 4px 8px;
        border-top: none;
    }

    .insight-comment-panel__toolbar {
        display: flex;
        align-items: center;
        gap: 2px;
    }

    .insight-comment-panel__tool-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        border: none;
        background: transparent;
        border-radius: 50%;
        cursor: pointer;
        color: rgba(0, 0, 0, 0.55);
        transition: background-color 150ms ease;
    }

    .insight-comment-panel__tool-btn:hover {
        background-color: rgba(0, 0, 0, 0.08);
        color: rgba(0, 0, 0, 0.75);
    }

    .insight-comment-panel__tool-btn svg {
        width: 20px;
        height: 20px;
    }

    .insight-comment-panel__tool-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        color: rgba(0, 0, 0, 0.45);
        cursor: default;
        pointer-events: none;
        user-select: none;
    }

    .insight-comment-panel__tool-icon svg {
        width: 20px;
        height: 20px;
    }

    .insight-comment-panel__submit-btn {
        padding: 6px 16px;
        border: none;
        border-radius: 16px;
        font-family: -apple-system, system-ui, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        font-size: 16px;
        font-weight: 600;
        cursor: pointer;
        transition: background-color 167ms ease, color 167ms ease;
        background-color: transparent;
        color: rgba(0, 0, 0, 0.35);
    }

    .insight-comment-panel__submit-btn:disabled {
        cursor: not-allowed;
        opacity: 0.65;
    }

    .insight-comment-panel__submit-btn.is-active {
        background-color: #0a66c2;
        color: #ffffff;
        cursor: pointer;
    }

    .insight-comment-panel__submit-btn.is-active:hover {
        background-color: #004182;
    }

    .insight-comment-panel__submit-btn.is-active:active {
        background-color: #00294d;
    }

    .insight-comment-panel__toggle-row {
        display: flex;
        justify-content: center;
        margin-top: 12px;
        margin-bottom: 4px;
    }

    .insight-comment-panel__toggle-pill {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        background: #EBF4FD;
        padding: 4px 12px;
        border-radius: 12px;
        border: none;
        cursor: pointer;
        font-family: -apple-system, system-ui, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        font-size: 14px;
        font-weight: 500;
        color: #191919;
        transition: background-color 150ms ease;
    }

    .insight-comment-panel__toggle-pill:hover {
        background: #d4e8fa;
    }

    .insight-comment-panel__toggle-pill svg {
        width: 14px;
        height: 14px;
        color: #666666;
    }

    .insight-comment-panel__suggestions {
        margin-top: 4px;
    }

    .insight-comment-panel__section-label {
        font-size: 14px;
        font-weight: 500;
        line-height: 1.5;
        color: #666666;
        margin-top: 16px;
        margin-bottom: 12px;
    }

    .insight-comment-panel__suggestion-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .insight-comment-panel__suggestion-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: #EBF4FD;
        border-radius: 8px;
        padding: 8px 12px 8px 16px;
        transition: background-color 150ms ease;
    }

    .insight-comment-panel__suggestion-card:hover {
        background: #d4e8fa;
    }

    .insight-comment-panel__suggestion-text {
        flex: 1;
        min-width: 0;
        font-size: 14px;
        font-weight: 400;
        line-height: 1.4;
        color: #191919;
    }

    .insight-comment-panel__insert-btn {
        margin-left: 12px;
        flex-shrink: 0;
        background: rgba(10, 102, 194, 0.1);
        padding: 6px 12px;
        border-radius: 16px;
        border: none;
        cursor: pointer;
        font-family: -apple-system, system-ui, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        font-size: 14px;
        font-weight: 600;
        color: #0A66C2;
        transition: background-color 150ms ease;
    }

    .insight-comment-panel__insert-btn:hover {
        background: rgba(10, 102, 194, 0.2);
    }

    .insight-comment-panel__insert-btn:active {
        background: rgba(10, 102, 194, 0.3);
    }

    .insight-comment-panel__footer {
        display: flex;
        justify-content: center;
        margin-top: 16px;
    }

    .insight-comment-panel__regenerate-btn {
        display: flex;
        align-items: center;
        gap: 6px;
        background: transparent;
        border: 1px solid #0A66C2;
        border-radius: 16px;
        padding: 6px 16px;
        cursor: pointer;
        font-family: -apple-system, system-ui, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        font-size: 14px;
        font-weight: 600;
        color: #0A66C2;
        transition: background-color 150ms ease;
    }

    .insight-comment-panel__regenerate-btn:hover {
        background: rgba(10, 102, 194, 0.08);
    }

    .insight-comment-panel__regenerate-btn:active {
        background: rgba(10, 102, 194, 0.15);
    }

    .insight-comment-panel__regenerate-btn:disabled {
        opacity: 0.65;
        cursor: not-allowed;
    }

    .insight-comment-panel__regenerate-btn svg {
        width: 16px;
        height: 16px;
    }

    .insight-comment-panel__skeleton-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .insight-comment-panel__skeleton-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: #EBF4FD;
        border-radius: 8px;
        padding: 12px 12px 12px 16px;
    }

    .insight-comment-panel__skeleton-text {
        flex: 1;
        height: 16px;
        background: linear-gradient(90deg, #dce8f5 25%, #c9ddf0 50%, #dce8f5 75%);
        background-size: 200% 100%;
        border-radius: 4px;
        animation: shimmer 1.5s ease-in-out infinite;
        margin-right: 12px;
    }

    .insight-comment-panel__skeleton-btn {
        width: 52px;
        height: 28px;
        background: linear-gradient(90deg, #dce8f5 25%, #c9ddf0 50%, #dce8f5 75%);
        background-size: 200% 100%;
        border-radius: 16px;
        animation: shimmer 1.5s ease-in-out infinite;
        flex-shrink: 0;
    }

    @keyframes shimmer {
        0% { background-position: 200% 0; }
        100% { background-position: -200% 0; }
    }

    .insight-comment-panel__error {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        padding: 16px;
        margin-top: 12px;
        background: #FFF5F5;
        border-radius: 8px;
        border: 1px solid #FED7D7;
    }

    .insight-comment-panel__error-text {
        font-size: 13px;
        color: #C53030;
        text-align: center;
        line-height: 1.4;
    }

    .insight-comment-panel__retry-btn {
        display: flex;
        align-items: center;
        gap: 6px;
        background: transparent;
        border: 1px solid #C53030;
        border-radius: 16px;
        padding: 4px 14px;
        cursor: pointer;
        font-family: -apple-system, system-ui, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        font-size: 13px;
        font-weight: 600;
        color: #C53030;
        transition: background-color 150ms ease;
    }

    .insight-comment-panel__retry-btn:hover {
        background: rgba(197, 48, 48, 0.08);
    }

    .insight-comment-panel__retry-btn svg {
        width: 14px;
        height: 14px;
    }
`;

function ConnectedEngagementIcon({ postElement }) {
    const [isLoading, setIsLoading] = useState(false);
    const [isPanelOpen, setIsPanelOpen] = useState(false);

    useEffect(() => {
        if (!isPanelOpen) return;

        const nativeCommentBtn = findCommentButton(postElement);
        if (!nativeCommentBtn) return;

        const closePanel = () => {
            if (isPanelOpen) {
                removeCommentPanel(postElement);
                setIsPanelOpen(false);
            }
        };

        nativeCommentBtn.addEventListener('click', closePanel);
        return () => nativeCommentBtn.removeEventListener('click', closePanel);
    }, [isPanelOpen, postElement]);

    const handleClick = useCallback(async () => {
        if (isLoading) return;

        if (isPanelOpen) {
            removeCommentPanel(postElement);
            setIsPanelOpen(false);
            return;
        }

        setIsLoading(true);
        closeNativeCommentBox(postElement);

        try {
            const postData = await extractPostData(postElement);

            const success = injectCommentPanel(postElement, postData, () => {
                removeCommentPanel(postElement);
                setIsPanelOpen(false);
            });

            if (success) setIsPanelOpen(true);
        } catch (error) {
            console.error('InsightAI: Failed to open comment panel:', error);
        } finally {
            setIsLoading(false);
        }
    }, [postElement, isLoading, isPanelOpen]);

    return (
        <EngagementIcon
            onClick={handleClick}
            isLoading={isLoading}
            isActive={isPanelOpen}
            title="Get comment suggestions"
        />
    );
}

export function injectIcon(postElement) {
    if (isPostProcessed(postElement)) return false;

    const commentButton = findCommentButton(postElement);
    if (!commentButton) {
        console.log('InsightAI: Comment button not found in post');
        return false;
    }

    const existingContainer = postElement.querySelector(`.${CONTAINER_CLASS}`);
    if (existingContainer) {
        markPostAsProcessed(postElement);
        return false;
    }

    const actionBar = findActionBar(postElement);
    if (!actionBar) {
        console.log('InsightAI: Action bar not found in post');
        return false;
    }

    const { host, container } = createShadowContainer();
    const insertionPoint = findInsertionPoint(actionBar, commentButton);

    if (insertionPoint) {
        if (insertionPoint.referenceNode) {
            insertionPoint.parent.insertBefore(host, insertionPoint.referenceNode);
        } else {
            insertionPoint.parent.appendChild(host);
        }
    } else {
        actionBar.appendChild(host);
    }

    try {
        const root = createRoot(container);
        root.render(<ConnectedEngagementIcon postElement={postElement} />);

        reactRoots.set(host, root);
        markPostAsProcessed(postElement);

        console.log('InsightAI: Successfully injected icon');
        return true;
    } catch (error) {
        console.error('InsightAI: Failed to inject icon:', error);
        host.remove();
        return false;
    }
}

function createPanelShadowContainer() {
    const host = document.createElement('div');
    host.className = PANEL_CONTAINER_CLASS;
    host.style.cssText = `display: block; width: 100%;`;

    const shadowRoot = host.attachShadow({ mode: 'open' });

    const styleSheet = document.createElement('style');
    styleSheet.textContent = PANEL_SHADOW_STYLES;
    shadowRoot.appendChild(styleSheet);

    const container = document.createElement('div');
    container.className = 'insight-ai-panel-root';
    shadowRoot.appendChild(container);

    return { host, container };
}

function injectCommentPanel(postElement, postData, onClose) {
    removeCommentPanel(postElement);

    const { host, container } = createPanelShadowContainer();

    const actionBar = findActionBar(postElement);
    if (actionBar?.parentElement) {
        actionBar.parentElement.insertBefore(host, actionBar.nextSibling);
    } else {
        postElement.appendChild(host);
    }

    try {
        const root = createRoot(container);
        root.render(
            <CommentPanel
                postElement={postElement}
                postData={postData}
                onClose={onClose}
            />
        );

        panelRoots.set(postElement, { root, host });
        console.log('InsightAI: Comment panel injected successfully');
        return true;
    } catch (error) {
        console.error('InsightAI: Failed to inject comment panel:', error);
        host.remove();
        return false;
    }
}

function removeCommentPanel(postElement) {
    const panelData = panelRoots.get(postElement);
    if (panelData) {
        try {
            panelData.root.unmount();
            panelData.host.remove();
        } catch (e) {
            // ignore cleanup errors
        }
        panelRoots.delete(postElement);
    }

    postElement.querySelector(`.${PANEL_CONTAINER_CLASS}`)?.remove();
}

export function removeIcon(postElement) {
    const host = postElement?.querySelector(`.${CONTAINER_CLASS}`);
    if (host) {
        const root = reactRoots.get(host);
        if (root) {
            root.unmount();
            reactRoots.delete(host);
        }
        host.remove();
        postElement.removeAttribute('data-insight-ai-processed');
    }
    removeCommentPanel(postElement);
}

export function cleanupAllIcons() {
    reactRoots.forEach((root, host) => {
        try { root.unmount(); host.remove(); }
        catch (error) { console.error('InsightAI: Cleanup error:', error); }
    });
    reactRoots.clear();

    panelRoots.forEach(({ root, host }) => {
        try { root.unmount(); host.remove(); }
        catch (error) { console.error('InsightAI: Panel cleanup error:', error); }
    });
    panelRoots.clear();
}

export function cleanupOrphans() {
    const iconOrphans = [];
    reactRoots.forEach((root, host) => {
        if (!document.contains(host)) iconOrphans.push(host);
    });

    iconOrphans.forEach((host) => {
        try { reactRoots.get(host)?.unmount(); } catch (e) { /* detached */ }
        reactRoots.delete(host);
    });

    const panelOrphans = [];
    panelRoots.forEach(({ root, host }, postEl) => {
        if (!document.contains(host)) panelOrphans.push(postEl);
    });

    panelOrphans.forEach((postEl) => {
        try { panelRoots.get(postEl)?.root?.unmount(); } catch (e) { /* detached */ }
        panelRoots.delete(postEl);
    });

    const totalOrphans = iconOrphans.length + panelOrphans.length;
    if (totalOrphans > 0) {
        console.log(`InsightAI: Cleaned up ${totalOrphans} orphaned element(s)`);
    }
}

export { CONTAINER_CLASS, PANEL_CONTAINER_CLASS };
