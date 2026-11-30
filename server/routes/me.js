import express from 'express';
import { requireAuth } from '../middleware/requireAuth.js';

const router = express.Router();

router.get('/me', requireAuth, (req, res) => {
  res.json({
    user: req.user,
    session: {
      id: req.session.id,
      expiresAt: req.session.expiresAt,
    },
  });
});

export default router;
