import express from 'express';
import cors from 'cors';
import commentRoutes from './routes/commentRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'InsightAI server is running',
        timestamp: new Date().toISOString()
    });
});

app.use('/api', commentRoutes);

app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: {
            message: `Route ${req.method} ${req.originalUrl} not found`,
            code: 'NOT_FOUND'
        }
    });
});

app.use(errorHandler);

export default app;
