import React, { useState, useRef, useCallback, useEffect } from 'react';
import { generateComments } from '../services/apiService';

function CommentPanel({ postElement, postData, onClose }) {
    const [commentText, setCommentText] = useState('');
    const [isFocused, setIsFocused] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [profileImage, setProfileImage] = useState(null);

    const [suggestions, setSuggestions] = useState([]);
    const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
    const [suggestionsError, setSuggestionsError] = useState(null);
    const [showSuggestions, setShowSuggestions] = useState(true);

    const inputRef = useRef(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            inputRef.current?.focus();
        }, 100);

        const photoUrl = getUserProfileImage();
        if (photoUrl) setProfileImage(photoUrl);

        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        if (postData?.content) fetchSuggestions();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const fetchSuggestions = useCallback(async () => {
        if (!postData?.content) {
            setSuggestionsError('No post content available to generate suggestions.');
            return;
        }

        setIsLoadingSuggestions(true);
        setSuggestionsError(null);
        setSuggestions([]);

        try {
            const result = await generateComments(postData);
            setSuggestions(result.comments || []);
            setShowSuggestions(true);
        } catch (error) {
            console.error('InsightAI: Failed to fetch suggestions:', error);
            setSuggestionsError(error.message || 'Failed to generate suggestions. Please try again.');
        } finally {
            setIsLoadingSuggestions(false);
        }
    }, [postData]);

    const handleInput = useCallback((e) => {
        setCommentText(e.target.innerText || '');
    }, []);

    const handleKeyDown = useCallback((e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (commentText.trim().length > 0 && !isSubmitting) handleSubmit();
        }
        if (e.key === 'Escape') onClose?.();
    }, [commentText, isSubmitting, onClose]);

    const handleSubmit = useCallback(async () => {
        const text = commentText.trim();
        if (!text || isSubmitting) return;

        setIsSubmitting(true);

        try {
            const commentButton = findNativeCommentButton(postElement);
            if (commentButton) commentButton.click();

            await waitForElement(postElement, '.ql-editor, [contenteditable="true"][role="textbox"]', 2000);

            const nativeInput = postElement.querySelector(
                '.ql-editor[data-placeholder], [contenteditable="true"][role="textbox"]'
            );

            if (nativeInput) {
                nativeInput.focus();
                nativeInput.innerHTML = `<p>${escapeHtml(text)}</p>`;
                nativeInput.dispatchEvent(new Event('input', { bubbles: true }));
                nativeInput.dispatchEvent(new Event('change', { bubbles: true }));

                await delay(300);

                const submitButton = postElement.querySelector(
                    'button.comments-comment-box__submit-button, ' +
                    'button[class*="comments-comment-box__submit"], ' +
                    'button[type="submit"][class*="comment"]'
                );

                if (submitButton && !submitButton.disabled) submitButton.click();
            }

            if (inputRef.current) inputRef.current.innerText = '';
            setCommentText('');
            onClose?.();

        } catch (error) {
            console.error('InsightAI: Failed to submit comment:', error);
        } finally {
            setIsSubmitting(false);
        }
    }, [commentText, isSubmitting, postElement, onClose]);

    const handlePaste = useCallback((e) => {
        e.preventDefault();
        document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
    }, []);

    const handleInsert = useCallback((text) => {
        if (inputRef.current) {
            inputRef.current.innerText = text;
            setCommentText(text);
            setIsFocused(true);
            inputRef.current.focus();
        }
    }, []);

    const handleToggleSuggestions = useCallback(() => {
        setShowSuggestions(prev => !prev);
    }, []);

    const hasText = commentText.trim().length > 0;

    return (
        <div className="insight-comment-panel">
            <div className="insight-comment-panel__inner">
                <div className="insight-comment-panel__avatar">
                    <div className="insight-comment-panel__avatar-circle">
                        {profileImage ? (
                            <img
                                src={profileImage}
                                alt="Profile"
                                className="insight-comment-panel__avatar-img"
                            />
                        ) : (
                            <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16">
                                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                            </svg>
                        )}
                    </div>
                </div>

                <div className={`insight-comment-panel__input-wrapper ${isFocused || hasText ? 'is-expanded' : ''}`}>
                    <div className="insight-comment-panel__input-row">
                        <div
                            ref={inputRef}
                            className="insight-comment-panel__input"
                            contentEditable
                            role="textbox"
                            aria-label="Add a comment…"
                            aria-multiline="true"
                            data-placeholder="Add a comment…"
                            onInput={handleInput}
                            onFocus={() => setIsFocused(true)}
                            onBlur={() => setIsFocused(false)}
                            onKeyDown={handleKeyDown}
                            onPaste={handlePaste}
                            suppressContentEditableWarning
                        />

                        {!isFocused && !hasText && (
                            <div className="insight-comment-panel__inline-icons">
                                <span className="insight-comment-panel__tool-icon" aria-hidden="true" title="Emoji">
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-5-6c.78 2.34 2.72 4 5 4s4.22-1.66 5-4H7zm2-3c.55 0 1-.45 1-1s-.45-1-1-1-1 .45-1 1 .45 1 1 1zm6 0c.55 0 1-.45 1-1s-.45-1-1-1-1 .45-1 1 .45 1 1 1z" />
                                    </svg>
                                </span>
                                <span className="insight-comment-panel__tool-icon" aria-hidden="true" title="Image">
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                        <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14zm-5-7l-3 3.72L9 13l-3 4h12l-4-5z" />
                                    </svg>
                                </span>
                            </div>
                        )}
                    </div>

                    {(isFocused || hasText) && (
                        <div className="insight-comment-panel__actions">
                            <div className="insight-comment-panel__toolbar">
                                <span className="insight-comment-panel__tool-icon" aria-hidden="true" title="Emoji">
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-5-6c.78 2.34 2.72 4 5 4s4.22-1.66 5-4H7zm2-3c.55 0 1-.45 1-1s-.45-1-1-1-1 .45-1 1 .45 1 1 1zm6 0c.55 0 1-.45 1-1s-.45-1-1-1-1 .45-1 1 .45 1 1 1z" />
                                    </svg>
                                </span>
                                <span className="insight-comment-panel__tool-icon" aria-hidden="true" title="Image">
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                        <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14zm-5-7l-3 3.72L9 13l-3 4h12l-4-5z" />
                                    </svg>
                                </span>
                            </div>

                            <button
                                type="button"
                                className={`insight-comment-panel__submit-btn ${hasText ? 'is-active' : ''}`}
                                disabled={!hasText || isSubmitting}
                                onClick={handleSubmit}
                                aria-label="Comment"
                            >
                                {isSubmitting ? 'Posting…' : 'Comment'}
                            </button>
                        </div>
                    )}
                </div>
            </div>

            <div className="insight-comment-panel__toggle-row">
                <button
                    type="button"
                    className="insight-comment-panel__toggle-pill"
                    onClick={handleToggleSuggestions}
                >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 2l2.09 6.26L20.18 9l-5 4.27L16.81 20 12 16.47 7.19 20l1.63-6.73L3.82 9l6.09-.74L12 2z" />
                    </svg>
                    <span>{showSuggestions ? 'Hide comment suggestions' : 'Show comment suggestions'}</span>
                </button>
            </div>

            {showSuggestions && (
                <div className="insight-comment-panel__suggestions">

                    {isLoadingSuggestions && (
                        <>
                            <div className="insight-comment-panel__section-label">Generating suggestions...</div>
                            <div className="insight-comment-panel__skeleton-list">
                                {[1, 2, 3, 4, 5].map(i => (
                                    <div key={i} className="insight-comment-panel__skeleton-card">
                                        <div className="insight-comment-panel__skeleton-text"></div>
                                        <div className="insight-comment-panel__skeleton-btn"></div>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

                    {suggestionsError && !isLoadingSuggestions && (
                        <div className="insight-comment-panel__error">
                            <div className="insight-comment-panel__error-text">{suggestionsError}</div>
                            <button
                                type="button"
                                className="insight-comment-panel__retry-btn"
                                onClick={fetchSuggestions}
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="23 4 23 10 17 10" />
                                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                                </svg>
                                <span>Retry</span>
                            </button>
                        </div>
                    )}

                    {suggestions.length > 0 && !isLoadingSuggestions && (
                        <>
                            <div className="insight-comment-panel__section-label">Suggested Comments</div>
                            <div className="insight-comment-panel__suggestion-list">
                                {suggestions.map((suggestion, index) => (
                                    <div key={index} className="insight-comment-panel__suggestion-card">
                                        <div className="insight-comment-panel__suggestion-text">
                                            {suggestion.text}
                                        </div>
                                        <button
                                            type="button"
                                            className="insight-comment-panel__insert-btn"
                                            onClick={() => handleInsert(suggestion.text)}
                                            aria-label={`Insert ${suggestion.style} comment`}
                                        >
                                            Insert
                                        </button>
                                    </div>
                                ))}
                            </div>

                            <div className="insight-comment-panel__footer">
                                <button
                                    type="button"
                                    className="insight-comment-panel__regenerate-btn"
                                    onClick={fetchSuggestions}
                                    disabled={isLoadingSuggestions}
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="23 4 23 10 17 10" />
                                        <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                                    </svg>
                                    <span>Regenerate</span>
                                </button>
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}

function getUserProfileImage() {
    const navPhoto = document.querySelector('img.global-nav__me-photo');
    if (navPhoto?.src) return navPhoto.src;

    const navImgs = document.querySelectorAll('nav img, .global-nav img');
    for (const img of navImgs) {
        const alt = (img.alt || '').toLowerCase();
        if (alt.includes('photo') || alt.includes('profile') || alt.includes('me')) {
            if (img.src && !img.src.includes('ghost')) return img.src;
        }
    }

    const meButton = document.querySelector('.global-nav__me img, [data-control-name="nav.settings_me"] img');
    if (meButton?.src && !meButton.src.includes('ghost')) return meButton.src;

    const sidebarImg = document.querySelector('.feed-identity-module__actor-meta img, .feed-identity-module img');
    if (sidebarImg?.src && !sidebarImg.src.includes('ghost')) return sidebarImg.src;

    return null;
}

function findNativeCommentButton(postElement) {
    if (!postElement) return null;

    const COMMENT_ICON_HINTS = ['M7 9h10v1H7z', 'M7 11.5h10v1H7z', 'M7 14h7v1H7z', 'comment'];
    const allButtons = postElement.querySelectorAll('button');

    for (const button of allButtons) {
        const svg = button.querySelector('svg');
        if (svg) {
            const svgHTML = svg.innerHTML || '';
            if (COMMENT_ICON_HINTS.some(hint => svgHTML.includes(hint))) return button;
        }
    }

    const ariaSelectors = [
        'button[aria-label*="Comment"]',
        'button[aria-label*="comment"]'
    ];
    for (const sel of ariaSelectors) {
        const btn = postElement.querySelector(sel);
        if (btn) return btn;
    }

    return null;
}

function waitForElement(container, selector, timeout = 2000) {
    return new Promise((resolve) => {
        const existing = container.querySelector(selector);
        if (existing) { resolve(existing); return; }

        const interval = 100;
        let elapsed = 0;
        const timer = setInterval(() => {
            const el = container.querySelector(selector);
            elapsed += interval;
            if (el || elapsed >= timeout) {
                clearInterval(timer);
                resolve(el || null);
            }
        }, interval);
    });
}

function delay(ms) {
    return new Promise(r => setTimeout(r, ms));
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

export default CommentPanel;
