import {
    extractPostContent,
    extractAuthorName,
    extractAuthorHeadline,
    extractPostTimestamp,
    extractPostUrl,
    detectMediaType
} from '../utils/domHelper';

export async function extractPostData(postElement) {
    if (!postElement) {
        console.warn('InsightAI: extractPostData called with null element');
        return createEmptyPostData();
    }

    const content = await extractPostContent(postElement, true);
    const author = extractAuthorName(postElement);
    const headline = extractAuthorHeadline(postElement);
    const timestamp = extractPostTimestamp(postElement);
    const postUrl = extractPostUrl(postElement);
    const mediaType = detectMediaType(postElement);

    const postData = { content, author, headline, timestamp, postUrl, mediaType, extractedAt: Date.now() };

    logPostData(postData);
    return postData;
}

function createEmptyPostData() {
    return {
        content: '',
        author: '',
        headline: '',
        timestamp: '',
        postUrl: '',
        mediaType: 'text',
        extractedAt: Date.now()
    };
}

function logPostData(postData) {
    const contentPreview = postData.content.length > 120
        ? postData.content.substring(0, 120) + '...'
        : postData.content;

    console.group('InsightAI: Extracted Post Data');
    console.log('Author    :', postData.author || '(unknown)');
    console.log('Headline  :', postData.headline || '(unknown)');
    console.log('Timestamp :', postData.timestamp || '(unknown)');
    console.log('Media Type:', postData.mediaType);
    console.log('Post URL  :', postData.postUrl || '(not found)');
    console.log('Content   :', contentPreview || '(empty)');
    console.log('Full data :', postData);
    console.groupEnd();
}
