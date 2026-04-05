import express, { Router } from 'express';
import {
  getForumPosts,
  getForumPost,
  getMyPosts,
  createForumPost,
  deleteForumPost,
  votePost,
  addComment,
  deleteComment,
  voteComment,
  markSolution,
} from '../../controllers/forum/forumController.js';
import { protect, optionalAuth } from '../../middleware/core-system/auth.js';
import { forumUpload } from '../../config/upload.js';

const router: Router = express.Router();

// Public (with optional auth for vote status)
router.get('/', optionalAuth, getForumPosts);
router.get('/my-posts', protect, getMyPosts);
router.get('/:id', optionalAuth, getForumPost);

// Protected routes
router.post('/', protect, forumUpload.array('attachments', 10), createForumPost);
router.delete('/:id', protect, deleteForumPost);
router.post('/:id/vote', protect, votePost);
router.post('/:id/comment', protect, addComment);
router.delete('/:id/comment/:commentId', protect, deleteComment);
router.post('/:id/comment/:commentId/vote', protect, voteComment);
router.put('/:id/comment/:commentId/solution', protect, markSolution);

export default router;
