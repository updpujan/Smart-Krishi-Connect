import { Request, Response } from 'express';
import ForumPost from '../models/ForumPost.js';
import { AuthRequest } from '../middleware/auth.js';

// @desc    Get all forum posts
// @route   GET /api/forum
// @access  Public
export const getForumPosts = async (req: Request, res: Response): Promise<void> => {
  try {
    const posts = await ForumPost.find()
      .populate('author', 'name email avatar organizationName')
      .populate('likes', 'name _id')
      .populate('comments.user', 'name email avatar organizationName')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: posts,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get single forum post
// @route   GET /api/forum/:id
// @access  Public
export const getForumPost = async (req: Request, res: Response): Promise<void> => {
  try {
    const post = await ForumPost.findById(req.params.id)
      .populate('author', 'name email avatar organizationName')
      .populate('likes', 'name _id')
      .populate('comments.user', 'name email avatar organizationName');

    if (!post) {
      res.status(404).json({
        success: false,
        message: 'Post not found',
      });
      return;
    }

    res.json({
      success: true,
      data: post,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Create forum post
// @route   POST /api/forum
// @access  Private
export const createForumPost = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const { content } = req.body;

    if (!content || content.trim().length === 0) {
      res.status(400).json({
        success: false,
        message: 'Post content is required',
      });
      return;
    }

    const post = await ForumPost.create({
      content: content.trim(),
      author: req.user._id,
      likes: [],
      comments: [],
    });

    const populatedPost = await ForumPost.findById(post._id)
      .populate('author', 'name email avatar organizationName')
      .populate('likes', 'name _id')
      .populate('comments.user', 'name email avatar organizationName');

    res.status(201).json({
      success: true,
      message: 'Post created successfully',
      data: populatedPost,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Update forum post
// @route   PUT /api/forum/:id
// @access  Private
export const updateForumPost = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const post = await ForumPost.findById(req.params.id);
    if (!post) {
      res.status(404).json({
        success: false,
        message: 'Post not found',
      });
      return;
    }

    // Check if user is the author
    if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Not authorized to update this post',
      });
      return;
    }

    const { content } = req.body;
    if (!content || content.trim().length === 0) {
      res.status(400).json({
        success: false,
        message: 'Post content is required',
      });
      return;
    }

    post.content = content.trim();
    await post.save();

    const populatedPost = await ForumPost.findById(post._id)
      .populate('author', 'name email avatar organizationName')
      .populate('likes', 'name _id')
      .populate('comments.user', 'name email avatar organizationName');

    res.json({
      success: true,
      message: 'Post updated successfully',
      data: populatedPost,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Delete forum post
// @route   DELETE /api/forum/:id
// @access  Private
export const deleteForumPost = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const post = await ForumPost.findById(req.params.id);
    if (!post) {
      res.status(404).json({
        success: false,
        message: 'Post not found',
      });
      return;
    }

    // Check if user is the author or admin
    if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Not authorized to delete this post',
      });
      return;
    }

    await ForumPost.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Post deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Like/Unlike forum post
// @route   POST /api/forum/:id/like
// @access  Private
export const toggleLike = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const post = await ForumPost.findById(req.params.id);
    if (!post) {
      res.status(404).json({
        success: false,
        message: 'Post not found',
      });
      return;
    }

    const userId = req.user._id;
    const likeIndex = post.likes.findIndex(
      (likeId) => likeId.toString() === userId.toString()
    );

    if (likeIndex > -1) {
      // Unlike
      post.likes.splice(likeIndex, 1);
    } else {
      // Like
      post.likes.push(userId);
    }

    await post.save();

    const populatedPost = await ForumPost.findById(post._id)
      .populate('author', 'name email avatar organizationName')
      .populate('likes', 'name _id')
      .populate('comments.user', 'name email avatar organizationName');

    res.json({
      success: true,
      message: likeIndex > -1 ? 'Post unliked' : 'Post liked',
      data: populatedPost,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Add comment to forum post
// @route   POST /api/forum/:id/comment
// @access  Private
export const addComment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const { text } = req.body;
    if (!text || text.trim().length === 0) {
      res.status(400).json({
        success: false,
        message: 'Comment text is required',
      });
      return;
    }

    const post = await ForumPost.findById(req.params.id);
    if (!post) {
      res.status(404).json({
        success: false,
        message: 'Post not found',
      });
      return;
    }

    post.comments.push({
      user: req.user._id,
      text: text.trim(),
    });

    await post.save();

    const populatedPost = await ForumPost.findById(post._id)
      .populate('author', 'name email avatar organizationName')
      .populate('likes', 'name _id')
      .populate('comments.user', 'name email avatar organizationName');

    res.status(201).json({
      success: true,
      message: 'Comment added successfully',
      data: populatedPost,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Delete comment from forum post
// @route   DELETE /api/forum/:postId/comment/:commentId
// @access  Private
export const deleteComment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const { postId, commentId } = req.params;

    const post = await ForumPost.findById(postId);
    if (!post) {
      res.status(404).json({
        success: false,
        message: 'Post not found',
      });
      return;
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      res.status(404).json({
        success: false,
        message: 'Comment not found',
      });
      return;
    }

    // Check if user is the comment author or admin
    if (comment.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Not authorized to delete this comment',
      });
      return;
    }

    post.comments.pull(commentId);
    await post.save();

    const populatedPost = await ForumPost.findById(post._id)
      .populate('author', 'name email avatar organizationName')
      .populate('likes', 'name _id')
      .populate('comments.user', 'name email avatar organizationName');

    res.json({
      success: true,
      message: 'Comment deleted successfully',
      data: populatedPost,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

