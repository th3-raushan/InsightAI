import { InferenceClient } from '@huggingface/inference';
import { buildSystemPrompt, buildUserPrompt } from '../utils/promptBuilder.js';

const HF_MODEL = 'MiniMaxAI/MiniMax-M2.1:novita';

function getClient() {
    const token = process.env.HF_ACCESS_TOKEN;

    if (!token || token === 'your_huggingface_token_here') {
        const error = new Error(
            'Hugging Face access token is not configured. ' +
            'Please set HF_ACCESS_TOKEN in your server/.env file. ' +
            'Get a token at: https://huggingface.co/settings/tokens'
        );
        error.statusCode = 503;
        error.code = 'AI_NOT_CONFIGURED';
        throw error;
    }

    return new InferenceClient(token);
}

export async function generateCommentSuggestions(postData) {
    const client = getClient();

    const systemPrompt = buildSystemPrompt();
    const userPrompt = buildUserPrompt(postData);

    console.log(`  → Calling Hugging Face model: ${HF_MODEL}`);

    try {
        const response = await client.chatCompletion({
            model: HF_MODEL,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ],
            max_tokens: 1500,
            temperature: 0.7,
            top_p: 0.9
        });

        const generatedText = response.choices?.[0]?.message?.content;

        if (!generatedText) {
            throw createServiceError(
                'AI model returned an empty response. Please try again.',
                'AI_EMPTY_RESPONSE',
                502
            );
        }

        console.log('  ✓ AI response received, parsing...');

        return parseAIResponse(generatedText);

    } catch (error) {
        console.error('  ✖ HF API Error Details:', {
            message: error.message,
            name: error.name,
            status: error.status || error.statusCode,
            cause: error.cause,
        });

        if (error.code === 'AI_EMPTY_RESPONSE' || error.code === 'AI_NOT_CONFIGURED') {
            throw error;
        }

        if (error.message?.includes('401') || error.message?.includes('Unauthorized')) {
            throw createServiceError(
                'Invalid Hugging Face access token. Please check your HF_ACCESS_TOKEN in the .env file.',
                'AI_AUTH_ERROR',
                401
            );
        }

        if (error.message?.includes('429') || error.message?.includes('Rate limit')) {
            throw createServiceError(
                'AI rate limit reached. Please wait a moment and try again.',
                'AI_RATE_LIMIT',
                429
            );
        }

        if (error.message?.includes('503') || error.message?.includes('loading')) {
            throw createServiceError(
                'The AI model is currently loading. Please try again in 20-30 seconds.',
                'AI_MODEL_LOADING',
                503
            );
        }

        throw createServiceError(
            `AI service error: ${error.message}`,
            'AI_SERVICE_ERROR',
            502
        );
    }
}

function parseAIResponse(rawText) {
    let cleaned = rawText.trim();
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '');
    cleaned = cleaned.replace(/\s*```$/i, '');
    cleaned = cleaned.trim();

    let parsed;
    try {
        parsed = JSON.parse(cleaned);
    } catch (parseError) {
        const jsonMatch = cleaned.match(/\{[\s\S]*"comments"[\s\S]*\}/);
        if (jsonMatch) {
            try {
                parsed = JSON.parse(jsonMatch[0]);
            } catch {
                throw createServiceError(
                    'Failed to parse AI response. The model returned invalid JSON.',
                    'AI_PARSE_ERROR',
                    502
                );
            }
        } else {
            throw createServiceError(
                'Failed to parse AI response. The model did not return valid JSON.',
                'AI_PARSE_ERROR',
                502
            );
        }
    }

    if (!parsed.comments || !Array.isArray(parsed.comments)) {
        throw createServiceError(
            'AI response is missing the "comments" array.',
            'AI_INVALID_STRUCTURE',
            502
        );
    }

    const validStyles = ['Insightful', 'Supportive', 'Engaging', 'Professional', 'Casual'];
    const validatedComments = parsed.comments
        .filter(c => c && typeof c.text === 'string' && c.text.trim().length > 0)
        .map((comment, index) => ({
            style: validStyles[index] || comment.style || 'General',
            text: comment.text.trim()
        }));

    if (validatedComments.length === 0) {
        throw createServiceError(
            'AI generated comments were empty or invalid.',
            'AI_INVALID_COMMENTS',
            502
        );
    }

    return {
        postSummary: parsed.postSummary || 'Post analysis complete.',
        comments: validatedComments.slice(0, 5)
    };
}

function createServiceError(message, code, statusCode) {
    const error = new Error(message);
    error.code = code;
    error.statusCode = statusCode;
    return error;
}
