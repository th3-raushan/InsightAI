const API_BASE_URL = 'http://localhost:3000/api';

export async function generateComments(postData) {
    try {
        const response = await fetch(`${API_BASE_URL}/generate-comments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                content: postData.content,
                author: postData.author,
                headline: postData.headline,
                mediaType: postData.mediaType,
                timestamp: postData.timestamp,
                postUrl: postData.postUrl
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data?.error?.message || 'Failed to generate comments. Please try again.');
        }

        return data.data;

    } catch (error) {
        if (error.name === 'TypeError' && error.message.includes('fetch')) {
            throw new Error('Unable to reach the InsightAI server. Please make sure the server is running.');
        }
        throw error;
    }
}
