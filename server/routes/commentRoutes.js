import { Router } from 'express';
import { generateComments } from '../controllers/commentController.js';

const router = Router();

router.post('/generate-comments', generateComments);

export default router;
