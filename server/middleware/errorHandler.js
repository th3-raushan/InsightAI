export function errorHandler(err, req, res, next) {
    console.error('\n  ✖ Server Error:', err.message);

    const statusCode = err.statusCode || err.status || 500;

    const errorResponse = {
        success: false,
        error: {
            message: err.message || 'An unexpected error occurred.',
            code: err.code || 'INTERNAL_ERROR'
        }
    };

    if (process.env.NODE_ENV !== 'production') {
        errorResponse.error.stack = err.stack;
    }

    res.status(statusCode).json(errorResponse);
}
