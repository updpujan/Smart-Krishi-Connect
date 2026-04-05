import { Request, Response } from 'express';
import mongoose from 'mongoose';
import ForumPost from '../../models/forum/ForumPost.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';

// @desc    Get all forum posts (with search, filter, pagination)
// @route   GET /api/forum
// @access  Public (optionalAuth)
export const getForumPosts = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const search = (req.query.search as string) || '';
    const searchBy = (req.query.searchBy as string) || 'all'; // title, tag, all
    const typeFilter = (req.query.type as string) || '';

    const query: any = { isDeleted: false, isDisabled: false };

    // Search
    if (search) {
      if (searchBy === 'title') {
        query.title = { $regex: search, $options: 'i' };
      } else if (searchBy === 'tag') {
        query.tags = { $regex: search, $options: 'i' };
      } else {
        // all
        query.$or = [
          { title: { $regex: search, $options: 'i' } },
          { tags: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
        ];
      }
    }

    // Type filter
    if (typeFilter && typeFilter !== 'all') {
      query.type = typeFilter;
    }

    const total = await ForumPost.countDocuments(query);
    const posts = await ForumPost.find(query)
      .populate('author', 'name email avatar organizationName')
      .select('-comments')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    // Add computed fields
    const postsWithCounts = posts.map((post) => {
      const obj = post.toObject();
      return {
        ...obj,
        views: obj.viewedBy?.length || 0,
        upvoteCount: obj.upvotes?.length || 0,
        downvoteCount: obj.downvotes?.length || 0,
        voteScore: (obj.upvotes?.length || 0) - (obj.downvotes?.length || 0),
        commentCount: 0, // No comments loaded in listing
        hasUpvoted: req.user ? obj.upvotes?.some((id: any) => id.toString() === req.user!._id.toString()) : false,
        hasDownvoted: req.user ? obj.downvotes?.some((id: any) => id.toString() === req.user!._id.toString()) : false,
      };
    });

    // We need comment counts, hasSolution, and bestSolution - do a separate aggregation
    const postIds = posts.map(p => p._id);
    const commentAgg = await ForumPost.aggregate([
      { $match: { _id: { $in: postIds } } },
      {
        $project: {
          type: 1,
          commentCount: { $size: { $filter: { input: '$comments', as: 'c', cond: { $and: [{ $eq: ['$$c.isDeleted', false] }, { $eq: ['$$c.depth', 0] }] } } } },
          hasSolution: { $gt: [{ $size: { $filter: { input: '$comments', as: 'c', cond: { $and: [{ $eq: ['$$c.isSolution', true] }, { $eq: ['$$c.isDeleted', false] }] } } } }, 0] },
          solutionComments: { $filter: { input: '$comments', as: 'c', cond: { $and: [{ $eq: ['$$c.isSolution', true] }, { $eq: ['$$c.isDeleted', false] }] } } }
        }
      }
    ]);
    const countMap: Record<string, number> = {};
    const solutionMap: Record<string, boolean> = {};
    const bestSolutionMap: Record<string, any> = {};
    commentAgg.forEach((c: any) => {
      countMap[c._id.toString()] = c.commentCount;
      solutionMap[c._id.toString()] = c.hasSolution;
      // For Q/A posts, pick the best solution: highest vote score, then earliest to reach that score (by createdAt as proxy)
      if (c.type === 'qa' && c.solutionComments && c.solutionComments.length > 0) {
        const sorted = c.solutionComments
          .map((s: any) => ({
            ...s,
            voteScore: (s.upvotes?.length || 0) - (s.downvotes?.length || 0),
          }))
          .sort((a: any, b: any) => {
            if (b.voteScore !== a.voteScore) return b.voteScore - a.voteScore;
            return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          });
        bestSolutionMap[c._id.toString()] = sorted[0];
      }
    });

    // Populate user info for best solution comments
    const userIdsToPopulate = new Set<string>();
    Object.values(bestSolutionMap).forEach((sol: any) => {
      if (sol?.user) userIdsToPopulate.add(sol.user.toString());
    });
    let userInfoMap: Record<string, any> = {};
    if (userIdsToPopulate.size > 0) {
      const User = mongoose.model('User');
      const users = await User.find(
        { _id: { $in: Array.from(userIdsToPopulate) } },
        'name organizationName avatar'
      ).lean();
      users.forEach((u: any) => { userInfoMap[u._id.toString()] = u; });
    }

    const finalPosts = postsWithCounts.map(p => {
      const bestSol = bestSolutionMap[p._id.toString()];
      return {
        ...p,
        commentCount: countMap[p._id.toString()] || 0,
        hasSolution: solutionMap[p._id.toString()] || false,
        bestSolution: bestSol ? {
          _id: bestSol._id,
          text: bestSol.text,
          voteScore: bestSol.voteScore,
          user: userInfoMap[bestSol.user?.toString()] || null,
          createdAt: bestSol.createdAt,
        } : null,
      };
    });

    res.json({
      success: true,
      data: {
        posts: finalPosts,
        pagination: { total, page, pages: Math.ceil(total / limit), limit },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get current user's posts with analytics
// @route   GET /api/forum/my-posts
// @access  Private
export const getMyPosts = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const posts = await ForumPost.find({ author: req.user._id, isDeleted: false, isDisabled: false })
      .populate('author', 'name email avatar organizationName')
      .sort({ createdAt: -1 });

    const postsWithAnalytics = posts.map((post) => {
      const obj = post.toObject();
      const activeComments = obj.comments.filter((c: any) => !c.isDeleted);
      return {
        _id: obj._id,
        title: obj.title,
        description: obj.description,
        type: obj.type,
        tags: obj.tags,
        author: obj.author,
        views: obj.viewedBy?.length || 0,
        upvoteCount: obj.upvotes?.length || 0,
        downvoteCount: obj.downvotes?.length || 0,
        voteScore: (obj.upvotes?.length || 0) - (obj.downvotes?.length || 0),
        commentCount: activeComments.filter((c: any) => c.depth === 0).length,
        createdAt: obj.createdAt,
        updatedAt: obj.updatedAt,
      };
    });

    res.json({ success: true, data: postsWithAnalytics });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get single forum post
// @route   GET /api/forum/:id
// @access  Public (optionalAuth)
export const getForumPost = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const post = await ForumPost.findById(req.params.id)
      .populate('author', 'name email avatar organizationName')
      .populate('comments.user', 'name email avatar organizationName');

    if (!post) {
      res.status(404).json({ success: false, message: 'Post not found' });
      return;
    }

    // If post is deleted, only admin can see it
    if ((post.isDeleted || post.isDisabled) && (!req.user || req.user.role !== 'admin')) {
      res.status(404).json({ success: false, message: 'Post not found' });
      return;
    }

    // Track unique views per account
    if (req.user && !post.viewedBy.some((id: any) => id.toString() === req.user!._id.toString())) {
      post.viewedBy.push(req.user._id);
      await post.save();
    }

    const obj = post.toObject();

    // Filter out deleted comments for non-admin users
    let visibleComments = obj.comments;
    if (!req.user || req.user.role !== 'admin') {
      visibleComments = obj.comments.filter((c: any) => !c.isDeleted);
    }

    const result = {
      ...obj,
      comments: visibleComments,
      views: obj.viewedBy?.length || 0,
      upvoteCount: obj.upvotes?.length || 0,
      downvoteCount: obj.downvotes?.length || 0,
      voteScore: (obj.upvotes?.length || 0) - (obj.downvotes?.length || 0),
      commentCount: visibleComments.filter((c: any) => !c.isDeleted && c.depth === 0).length,
      hasUpvoted: req.user ? obj.upvotes?.some((id: any) => id.toString() === req.user!._id.toString()) : false,
      hasDownvoted: req.user ? obj.downvotes?.some((id: any) => id.toString() === req.user!._id.toString()) : false,
      hasSolution: obj.type === 'qa' && obj.comments?.some((c: any) => c.isSolution && !c.isDeleted),
    };

    res.json({ success: true, data: result });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Create forum post
// @route   POST /api/forum
// @access  Private
export const createForumPost = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const { title, description, type, tags } = req.body;

    if (!title || !title.trim()) {
      res.status(400).json({ success: false, message: 'Title is required' });
      return;
    }
    if (!description || !description.trim()) {
      res.status(400).json({ success: false, message: 'Description is required' });
      return;
    }
    if (!type || !['qa', 'discussion', 'article'].includes(type)) {
      res.status(400).json({ success: false, message: 'Valid post type is required (qa, discussion, article)' });
      return;
    }

    // Build attachments from uploaded files
    const files = (req.files as Express.Multer.File[]) || [];
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const attachments = files.map(file => ({
      url: `${baseUrl}/uploads/forum/${file.filename}`,
      type: (file.mimetype.startsWith('video/') ? 'video' : 'image') as 'image' | 'video',
      originalName: file.originalname,
    }));

    const post = await ForumPost.create({
      title: title.trim(),
      description: description.trim(),
      type,
      tags: Array.isArray(tags) ? tags.map((t: string) => t.trim().toLowerCase()).filter(Boolean) : [],
      attachments,
      author: req.user._id,
    });

    const populatedPost = await ForumPost.findById(post._id)
      .populate('author', 'name email avatar organizationName');

    res.status(201).json({
      success: true,
      message: 'Post created successfully',
      data: populatedPost,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Soft-delete forum post
// @route   DELETE /api/forum/:id
// @access  Private (author or admin)
export const deleteForumPost = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const post = await ForumPost.findById(req.params.id);
    if (!post) {
      res.status(404).json({ success: false, message: 'Post not found' });
      return;
    }

    if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Not authorized to delete this post' });
      return;
    }

    post.isDeleted = true;
    post.deletedBy = req.user._id;
    post.deletedAt = new Date();
    post.deletionReason = post.deletionReason || 'Deleted by owner';
    await post.save();

    res.json({ success: true, message: 'Post deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Upvote/downvote a post
// @route   POST /api/forum/:id/vote
// @access  Private
export const votePost = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const { vote } = req.body; // 'up' or 'down'
    if (!vote || !['up', 'down'].includes(vote)) {
      res.status(400).json({ success: false, message: 'Invalid vote. Use "up" or "down".' });
      return;
    }

    const post = await ForumPost.findById(req.params.id);
    if (!post || post.isDeleted) {
      res.status(404).json({ success: false, message: 'Post not found' });
      return;
    }

    const userId = req.user._id.toString();
    const upIdx = post.upvotes.findIndex((id) => id.toString() === userId);
    const downIdx = post.downvotes.findIndex((id) => id.toString() === userId);

    if (vote === 'up') {
      if (upIdx > -1) {
        // Already upvoted - remove upvote
        post.upvotes.splice(upIdx, 1);
      } else {
        // Remove downvote if exists, add upvote
        if (downIdx > -1) post.downvotes.splice(downIdx, 1);
        post.upvotes.push(req.user._id);
      }
    } else {
      if (downIdx > -1) {
        // Already downvoted - remove downvote
        post.downvotes.splice(downIdx, 1);
      } else {
        // Remove upvote if exists, add downvote
        if (upIdx > -1) post.upvotes.splice(upIdx, 1);
        post.downvotes.push(req.user._id);
      }
    }

    await post.save();

    res.json({
      success: true,
      data: {
        upvoteCount: post.upvotes.length,
        downvoteCount: post.downvotes.length,
        voteScore: post.upvotes.length - post.downvotes.length,
        hasUpvoted: post.upvotes.some((id) => id.toString() === userId),
        hasDownvoted: post.downvotes.some((id) => id.toString() === userId),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Add comment/answer to a post
// @route   POST /api/forum/:id/comment
// @access  Private
export const addComment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const { text, parentCommentId } = req.body;
    if (!text || !text.trim()) {
      res.status(400).json({ success: false, message: 'Comment text is required' });
      return;
    }

    const post = await ForumPost.findById(req.params.id);
    if (!post || post.isDeleted) {
      res.status(404).json({ success: false, message: 'Post not found' });
      return;
    }

    let depth = 0;
    let parentComment = null;

    if (parentCommentId) {
      const parent = (post.comments as mongoose.Types.DocumentArray<any>).id(parentCommentId);
      if (!parent) {
        res.status(404).json({ success: false, message: 'Parent comment not found' });
        return;
      }
      if (parent.depth >= 3) {
        res.status(400).json({ success: false, message: 'Maximum nesting depth (4 levels) reached' });
        return;
      }
      depth = parent.depth + 1;
      parentComment = parentCommentId;
    }

    post.comments.push({
      user: req.user._id,
      text: text.trim(),
      parentComment,
      depth,
      upvotes: [],
      downvotes: [],
      isDeleted: false,
      isSolution: false,
    } as any);

    await post.save();

    const updatedPost = await ForumPost.findById(post._id)
      .populate('author', 'name email avatar organizationName')
      .populate('comments.user', 'name email avatar organizationName');

    res.status(201).json({
      success: true,
      message: 'Comment added successfully',
      data: updatedPost,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Soft-delete comment
// @route   DELETE /api/forum/:id/comment/:commentId
// @access  Private (comment author or admin)
export const deleteComment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const { id, commentId } = req.params;

    const post = await ForumPost.findById(id);
    if (!post) {
      res.status(404).json({ success: false, message: 'Post not found' });
      return;
    }

    const comment = (post.comments as mongoose.Types.DocumentArray<any>).id(commentId);
    if (!comment) {
      res.status(404).json({ success: false, message: 'Comment not found' });
      return;
    }

    if (comment.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Not authorized to delete this comment' });
      return;
    }

    const deletedAt = new Date();
    comment.isDeleted = true;
    comment.deletedBy = req.user._id;
    comment.deletedAt = deletedAt;
    comment.deletedReason = comment.deletedReason || 'Deleted by owner';

    // Cascade: soft-delete all descendant replies
    const cascadeDelete = (parentId: string) => {
      post.comments.forEach((c: any) => {
        if (c.parentComment?.toString() === parentId && !c.isDeleted) {
          c.isDeleted = true;
          c.deletedBy = req.user!._id;
          c.deletedAt = deletedAt;
          c.deletedReason = c.deletedReason || 'Deleted by owner';
          cascadeDelete(c._id.toString());
        }
      });
    };
    cascadeDelete(commentId);

    await post.save();

    res.json({ success: true, message: 'Comment deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Upvote/downvote a comment
// @route   POST /api/forum/:id/comment/:commentId/vote
// @access  Private
export const voteComment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const { vote } = req.body;
    if (!vote || !['up', 'down'].includes(vote)) {
      res.status(400).json({ success: false, message: 'Invalid vote. Use "up" or "down".' });
      return;
    }

    const post = await ForumPost.findById(req.params.id);
    if (!post || post.isDeleted) {
      res.status(404).json({ success: false, message: 'Post not found' });
      return;
    }

    const comment = (post.comments as mongoose.Types.DocumentArray<any>).id(req.params.commentId);
    if (!comment || comment.isDeleted) {
      res.status(404).json({ success: false, message: 'Comment not found' });
      return;
    }

    const userId = req.user._id.toString();
    const upIdx = comment.upvotes.findIndex((id: any) => id.toString() === userId);
    const downIdx = comment.downvotes.findIndex((id: any) => id.toString() === userId);

    if (vote === 'up') {
      if (upIdx > -1) {
        comment.upvotes.splice(upIdx, 1);
      } else {
        if (downIdx > -1) comment.downvotes.splice(downIdx, 1);
        comment.upvotes.push(req.user._id);
      }
    } else {
      if (downIdx > -1) {
        comment.downvotes.splice(downIdx, 1);
      } else {
        if (upIdx > -1) comment.upvotes.splice(upIdx, 1);
        comment.downvotes.push(req.user._id);
      }
    }

    await post.save();

    res.json({
      success: true,
      data: {
        commentId: comment._id,
        upvoteCount: comment.upvotes.length,
        downvoteCount: comment.downvotes.length,
        voteScore: comment.upvotes.length - comment.downvotes.length,
        hasUpvoted: comment.upvotes.some((id: any) => id.toString() === userId),
        hasDownvoted: comment.downvotes.some((id: any) => id.toString() === userId),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Mark a comment as solution (only for Q/A posts, only by post author)
// @route   PUT /api/forum/:id/comment/:commentId/solution
// @access  Private (post author only)
export const markSolution = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const post = await ForumPost.findById(req.params.id);
    if (!post || post.isDeleted) {
      res.status(404).json({ success: false, message: 'Post not found' });
      return;
    }

    if (post.type !== 'qa') {
      res.status(400).json({ success: false, message: 'Solution marking is only available for Q/A posts' });
      return;
    }

    if (post.author.toString() !== req.user._id.toString()) {
      res.status(403).json({ success: false, message: 'Only the post author can mark a solution' });
      return;
    }

    const comment = (post.comments as mongoose.Types.DocumentArray<any>).id(req.params.commentId);
    if (!comment || comment.isDeleted) {
      res.status(404).json({ success: false, message: 'Comment not found' });
      return;
    }

    // Toggle this comment's solution status (multiple solutions allowed)
    comment.isSolution = !comment.isSolution;

    await post.save();

    const updatedPost = await ForumPost.findById(post._id)
      .populate('author', 'name email avatar organizationName')
      .populate('comments.user', 'name email avatar organizationName');

    res.json({
      success: true,
      message: comment.isSolution ? 'Solution marked successfully' : 'Solution unmarked',
      data: updatedPost,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};
