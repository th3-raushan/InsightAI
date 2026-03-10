import { generateCommentSuggestions } from '../services/aiService.js';

export async function generateComments(req, res, next) {
    try {
        const { content, author, headline, mediaType, timestamp, postUrl } = req.body;

        if (!content || typeof content !== 'string' || content.trim().length === 0) {
            return res.status(400).json({
                success: false,
                error: {
                    message: 'Post content is required and must be a non-empty string.',
                    code: 'VALIDATION_ERROR'
                }
            });
        }

        if (content.trim().length < 10) {
            return res.status(400).json({
                success: false,
                error: {
                    message: 'Post content is too short to generate meaningful comments (minimum 10 characters).',
                    code: 'VALIDATION_ERROR'
                }
            });
        }

        const postData = {
            content: content.trim(),
            author: author?.trim() || 'Unknown',
            headline: headline?.trim() || '',
            mediaType: mediaType || 'text',
            timestamp: timestamp || '',
            postUrl: postUrl || ''
        };

        console.log(`\n  → Generating comments for post by "${postData.author}"...`);

        const result = await generateCommentSuggestions(postData);

        res.json({
            success: true,
            data: result
        });

    } catch (error) {
        next(error);
    }
}
