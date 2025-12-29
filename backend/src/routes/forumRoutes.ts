import express from 'express';
import {
  getForumPosts,
  getForumPost,
  createForumPost,
  updateForumPost,
  deleteForumPost,
  toggleLike,
  addComment,
  deleteComment,
} from '../controllers/forumController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/', getForumPosts);
router.get('/:id', getForumPost);
router.post('/', protect, createForumPost);
router.put('/:id', protect, updateForumPost);
router.delete('/:id', protect, deleteForumPost);
router.post('/:id/like', protect, toggleLike);
router.post('/:id/comment', protect, addComment);
router.delete('/:postId/comment/:commentId', protect, deleteComment);

export default router;

