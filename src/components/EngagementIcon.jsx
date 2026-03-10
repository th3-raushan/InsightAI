import React, { useMemo } from 'react';

function getSparkleIconPath() {
    if (typeof chrome !== 'undefined' && chrome.runtime?.getURL) {
        return chrome.runtime.getURL('ui-assets/sparkle-icon.png');
    }
    return '/ui-assets/sparkle-icon.png';
}

function EngagementIcon({
    onClick,
    isActive = false,
    isLoading = false,
    title = 'Get comment suggestions',
    className = ''
}) {
    const iconPath = useMemo(() => getSparkleIconPath(), []);

    const classNames = [
        'engagement-icon-wrapper',
        isActive && 'is-active',
        isLoading && 'is-loading',
        className
    ].filter(Boolean).join(' ');

    const handleClick = (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (isLoading) return;
        if (typeof onClick === 'function') onClick(event);
    };

    const handleKeyDown = (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            handleClick(event);
        }
    };

    return (
        <button
            type="button"
            className={classNames}
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            title={title}
            aria-label={title}
            aria-busy={isLoading}
            disabled={isLoading}
        >
            <img
                src={iconPath}
                alt=""
                className="engagement-icon"
                aria-hidden="true"
                draggable="false"
            />
        </button>
    );
}

export default EngagementIcon;
