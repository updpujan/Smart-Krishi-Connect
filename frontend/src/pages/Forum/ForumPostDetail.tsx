import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { ForumPost, ForumComment } from '../../types';
import { confirmDialog } from '@/lib/confirm-dialog';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

const ForumPostDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const [post, setPost] = useState<ForumPost | null>(null);
    const [loading, setLoading] = useState(true);
    const [commentText, setCommentText] = useState('');
    const [replyingTo, setReplyingTo] = useState<string | null>(null);
    const [replyText, setReplyText] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [votingPost, setVotingPost] = useState(false);
    const [votingComment, setVotingComment] = useState<string | null>(null);
    const { user, isAuthenticated } = useAuth();
    const navigate = useNavigate();

    const fetchPost = async () => {
        try {
            const response = await api.get(`/forum/${id}`);
            if (response.data.success) {
                setPost(response.data.data);
            }
        } catch (error) {
            console.error('Error fetching post:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchPost(); }, [id]);

    const handleVotePost = async (vote: 'up' | 'down') => {
        if (!isAuthenticated || !post || votingPost) return;
        setVotingPost(true);
        try {
            const response = await api.post(`/forum/${post._id}/vote`, { vote });
            if (response.data.success) {
                setPost(prev => prev ? {
                    ...prev,
                    ...response.data.data,
                } : null);
            }
        } catch (error) {
            console.error('Vote error:', error);
        } finally {
            setVotingPost(false);
        }
    };

    const handleVoteComment = async (commentId: string, vote: 'up' | 'down') => {
        if (!isAuthenticated || !post || votingComment) return;
        setVotingComment(commentId);
        try {
            const response = await api.post(`/forum/${post._id}/comment/${commentId}/vote`, { vote });
            if (response.data.success) {
                const voteData = response.data.data;
                setPost(prev => {
                    if (!prev) return null;
                    return {
                        ...prev,
                        comments: prev.comments.map(c =>
                            c._id === commentId ? {
                                ...c,
                                upvotes: Array(voteData.upvoteCount).fill(''),
                                downvotes: Array(voteData.downvoteCount).fill(''),
                            } : c
                        ),
                    };
                });
            }
        } catch (error) {
            console.error('Vote error:', error);
        } finally {
            setVotingComment(null);
        }
    };

    const handleAddComment = async (parentCommentId?: string) => {
        if (!isAuthenticated || !post) return;
        const text = parentCommentId ? replyText : commentText;
        if (!text.trim()) return;

        setSubmitting(true);
        try {
            const body: any = { text: text.trim() };
            if (parentCommentId) body.parentCommentId = parentCommentId;

            const response = await api.post(`/forum/${post._id}/comment`, body);
            if (response.data.success) {
                setPost(response.data.data);
                showSuccessToast(parentCommentId ? 'Reply posted.' : 'Comment posted.');
                if (parentCommentId) {
                    setReplyingTo(null);
                    setReplyText('');
                } else {
                    setCommentText('');
                }
            }
        } catch (error: any) {
            showErrorToast(error.response?.data?.message || 'Failed to add comment.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeletePost = async () => {
        if (!post || !(await confirmDialog({
            title: 'Delete this post?',
            description: 'This post will be removed from the community feed.',
            confirmLabel: 'Delete post',
            variant: 'destructive',
        }))) return;
        try {
            await api.delete(`/forum/${post._id}`);
            showSuccessToast('Post deleted.');
            navigate('/community/all');
        } catch (error) {
            console.error('Delete error:', error);
            showErrorToast('Failed to delete post.');
        }
    };

    const handleDeleteComment = async (commentId: string) => {
        if (!post || !(await confirmDialog({
            title: 'Delete this comment?',
            description: 'This comment will be removed from the discussion.',
            confirmLabel: 'Delete comment',
            variant: 'destructive',
        }))) return;
        try {
            await api.delete(`/forum/${post._id}/comment/${commentId}`);
            setPost(prev => {
                if (!prev) return null;
                return {
                    ...prev,
                    comments: prev.comments.map(c =>
                        c._id === commentId ? { ...c, isDeleted: true } : c
                    ),
                };
            });
            showSuccessToast('Comment deleted.');
        } catch (error) {
            console.error('Delete error:', error);
            showErrorToast('Failed to delete comment.');
        }
    };

    const handleMarkSolution = async (commentId: string) => {
        if (!post) return;
        try {
            const response = await api.put(`/forum/${post._id}/comment/${commentId}/solution`);
            if (response.data.success) {
                setPost(response.data.data);
                showSuccessToast('Marked as solution.');
            }
        } catch (error: any) {
            showErrorToast(error.response?.data?.message || 'Failed to mark solution.');
        }
    };

    // Build comment tree
    const commentTree = useMemo(() => {
        if (!post) return [];

        const visibleComments = post.comments.filter(c => !c.isDeleted);
        const topLevel = visibleComments.filter(c => !c.parentComment);

        const getChildren = (parentId: string): ForumComment[] => {
            return visibleComments
                .filter(c => c.parentComment === parentId)
                .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        };

        return { topLevel, getChildren };
    }, [post]);

    const getTypeBadge = (type: string) => {
        const styles: Record<string, string> = {
            qa: 'bg-blue-100 text-blue-700',
            discussion: 'bg-purple-100 text-purple-700',
            article: 'bg-amber-100 text-amber-700',
        };
        const labels: Record<string, string> = { qa: 'Q/A', discussion: 'Discussion', article: 'Article' };
        return (
            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${styles[type] || 'bg-gray-100'}`}>
                {labels[type] || type}
            </span>
        );
    };

    const formatDate = (d: string) => {
        const date = new Date(d);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) +
            ' at ' + date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };

    const getCommentUserName = (c: ForumComment) => {
        if (typeof c.user === 'object' && c.user) return (c.user as any).organizationName || (c.user as any).name || 'User';
        return 'User';
    };

    const isPostAuthor = user && post && post.author && (
        typeof post.author === 'object'
            ? (post.author as any)._id === user._id
            : post.author === user._id
    );

    const renderComment = (comment: ForumComment, depth: number = 0) => {
        if (!commentTree || !('getChildren' in commentTree)) return null;
        const children = commentTree.getChildren(comment._id);
        const isOwner = user && typeof comment.user === 'object' && (comment.user as any)._id === user._id;
        const upvoteCount = comment.upvotes?.length || 0;
        const downvoteCount = comment.downvotes?.length || 0;
        const voteScore = upvoteCount - downvoteCount;

        return (
            <div key={comment._id} className={`${depth > 0 ? 'ml-6 border-l-2 border-gray-200 pl-4' : ''} mt-3`}>
                <div className={`p-3 rounded-lg ${comment.isSolution ? 'bg-green-50 border border-green-200' : 'bg-gray-50'}`}>
                    {comment.isSolution && (
                        <div className="flex items-center gap-1 text-green-700 text-xs font-semibold mb-2">
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                            </svg>
                            Accepted Solution
                        </div>
                    )}

                    <div className="flex items-start gap-3">
                        {/* Vote buttons for comment */}
                        <div className="flex flex-col items-center gap-0.5 mt-0.5">
                            <button
                                onClick={(e) => { e.stopPropagation(); handleVoteComment(comment._id, 'up'); }}
                                disabled={!isAuthenticated || votingComment === comment._id}
                                className={`p-0.5 rounded hover:bg-gray-200 transition-colors disabled:opacity-40 ${false ? 'text-[#2d5016]' : 'text-gray-400'}`}
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                                </svg>
                            </button>
                            <span className={`text-xs font-bold ${voteScore > 0 ? 'text-[#2d5016]' : voteScore < 0 ? 'text-red-500' : 'text-gray-400'}`}>
                                {voteScore}
                            </span>
                            <button
                                onClick={(e) => { e.stopPropagation(); handleVoteComment(comment._id, 'down'); }}
                                disabled={!isAuthenticated || votingComment === comment._id}
                                className={`p-0.5 rounded hover:bg-gray-200 transition-colors disabled:opacity-40 ${false ? 'text-red-500' : 'text-gray-400'}`}
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </button>
                        </div>

                        <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm font-semibold text-gray-700">{getCommentUserName(comment)}</span>
                                <span className="text-xs text-gray-400">{formatDate(comment.createdAt)}</span>
                            </div>
                            <p className="text-sm text-gray-700 whitespace-pre-wrap">{comment.text}</p>

                            {/* Actions */}
                            <div className="flex items-center gap-3 mt-2">
                                {isAuthenticated && depth < 3 && (
                                    <button
                                        onClick={() => { setReplyingTo(replyingTo === comment._id ? null : comment._id); setReplyText(''); }}
                                        className="text-xs text-[#2d5016] hover:underline font-medium"
                                    >
                                        Reply
                                    </button>
                                )}
                                {post?.type === 'qa' && isPostAuthor && !comment.isSolution && depth === 0 && (
                                    <button
                                        onClick={() => handleMarkSolution(comment._id)}
                                        className="text-xs text-green-600 hover:underline font-medium"
                                    >
                                        ✓ Mark as Solution
                                    </button>
                                )}
                                {post?.type === 'qa' && isPostAuthor && comment.isSolution && (
                                    <button
                                        onClick={() => handleMarkSolution(comment._id)}
                                        className="text-xs text-gray-500 hover:underline font-medium"
                                    >
                                        Unmark Solution
                                    </button>
                                )}
                                {(isOwner || (user && user.role === 'admin')) && (
                                    <button
                                        onClick={() => handleDeleteComment(comment._id)}
                                        className="text-xs text-red-500 hover:underline font-medium"
                                    >
                                        Delete
                                    </button>
                                )}
                            </div>

                            {/* Reply input */}
                            {replyingTo === comment._id && (
                                <div className="mt-2 flex gap-2">
                                    <input
                                        type="text"
                                        value={replyText}
                                        onChange={(e) => setReplyText(e.target.value)}
                                        placeholder="Write a reply..."
                                        className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30"
                                        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAddComment(comment._id); } }}
                                    />
                                    <button
                                        onClick={() => handleAddComment(comment._id)}
                                        disabled={submitting || !replyText.trim()}
                                        className="px-3 py-2 bg-[#2d5016] text-white rounded-lg text-sm hover:bg-[#4a7c2a] disabled:opacity-50"
                                    >
                                        Reply
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Children */}
                {children.map(child => renderComment(child, depth + 1))}
            </div>
        );
    };

    if (loading) {
        return <div className="p-8 text-center text-gray-500">Loading post...</div>;
    }

    if (!post) {
        return <div className="p-8 text-center text-gray-500">Post not found</div>;
    }

    const isOwnerOfPost = user && post.author && (
        typeof post.author === 'object'
            ? (post.author as any)._id === user._id
            : post.author === user._id
    );

    const authorName = typeof post.author === 'object' && post.author
        ? (post.author as any).organizationName || (post.author as any).name || 'Unknown'
        : 'Unknown';

    return (
        <div className="page-shell 2xl:py-8">
            {/* Back button */}
            <button
                onClick={() => navigate(-1)}
                className="flex items-center gap-1 text-sm text-gray-500 hover:text-[#2d5016] mb-4 transition-colors"
            >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back
            </button>

            {/* Post */}
            <div className="mb-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm 2xl:p-8">
                <div className="flex items-start gap-4">
                    {/* Vote column */}
                    <div className="flex flex-col items-center gap-1 pt-2">
                        <button
                            onClick={() => handleVotePost('up')}
                            disabled={!isAuthenticated || votingPost}
                            className={`p-1.5 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-40 ${post.hasUpvoted ? 'text-[#2d5016] bg-green-50' : 'text-gray-400'}`}
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" />
                            </svg>
                        </button>
                        <span className={`text-lg font-bold ${post.voteScore > 0 ? 'text-[#2d5016]' : post.voteScore < 0 ? 'text-red-500' : 'text-gray-400'}`}>
                            {post.voteScore}
                        </span>
                        <button
                            onClick={() => handleVotePost('down')}
                            disabled={!isAuthenticated || votingPost}
                            className={`p-1.5 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-40 ${post.hasDownvoted ? 'text-red-500 bg-red-50' : 'text-gray-400'}`}
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                            </svg>
                        </button>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                            {getTypeBadge(post.type)}
                            {post.isDeleted && (
                                <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs font-semibold">Deleted</span>
                            )}
                        </div>

                        <h1 className="mb-2 text-xl font-bold text-gray-900 2xl:text-3xl">{post.title}</h1>

                        <div className="mb-4 flex items-center gap-3 text-xs text-gray-500 2xl:text-sm">
                            <span>by <strong className="text-gray-700">{authorName}</strong></span>
                            <span>{formatDate(post.createdAt)}</span>
                            <span className="flex items-center gap-1">
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                                {post.views} views
                            </span>
                        </div>

                        {/* Tags */}
                        {post.tags && post.tags.length > 0 && (
                            <div className="mb-4 flex flex-wrap gap-1.5">
                                {post.tags.map((tag, idx) => (
                                    <span key={idx} className="px-2.5 py-0.5 bg-[#2d5016]/10 text-[#2d5016] rounded-full text-xs font-medium">
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        )}

                        {/* Description */}
                        <div className="prose prose-sm max-w-none whitespace-pre-wrap text-gray-700 2xl:prose-base">
                            {post.description}
                        </div>

                        {/* Attachments */}
                        {post.attachments && post.attachments.length > 0 && (
                            <div className="mt-4">
                                <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Attachments ({post.attachments.length})</p>
                                <div className="grid grid-cols-2 gap-3 2xl:grid-cols-3">
                                    {post.attachments.map((att, idx) => (
                                        <div key={idx} className="rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
                                            {att.type === 'image' ? (
                                                <a href={att.url} target="_blank" rel="noopener noreferrer">
                                                    <img
                                                        src={att.url}
                                                        alt={att.originalName}
                                                        className="w-full h-48 object-cover hover:opacity-90 transition-opacity cursor-pointer"
                                                    />
                                                </a>
                                            ) : (
                                                <video
                                                    src={att.url}
                                                    controls
                                                    className="w-full h-48 bg-black"
                                                    preload="metadata"
                                                />
                                            )}
                                            <div className="px-2 py-1.5 text-[10px] text-gray-500 truncate">{att.originalName}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Post actions */}
                        {(isOwnerOfPost || (user && user.role === 'admin')) && (
                            <div className="mt-4 pt-3 border-t border-gray-100">
                                <button
                                    onClick={handleDeletePost}
                                    className="text-xs text-red-500 hover:underline font-medium"
                                >
                                    Delete Post
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Comments/Answers Section */}
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm 2xl:p-8">
                <h2 className="mb-4 text-lg font-bold text-gray-800 2xl:text-2xl">
                    {post.type === 'qa' ? 'Answers' : 'Comments'}
                    <span className="ml-2 text-sm font-normal text-gray-400 2xl:text-base">
                        ({post.comments?.filter(c => !c.isDeleted && !c.parentComment).length || 0})
                    </span>
                </h2>

                {/* Add comment */}
                {isAuthenticated ? (
                    <div className="mb-4 flex gap-2">
                        <textarea
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder={post.type === 'qa' ? 'Write your answer...' : 'Write a comment...'}
                            className="flex-1 resize-none rounded-lg border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30 2xl:text-base"
                            rows={3}
                        />
                        <button
                            onClick={() => handleAddComment()}
                            disabled={submitting || !commentText.trim()}
                            className="self-end rounded-lg bg-[#2d5016] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#4a7c2a] disabled:opacity-50 2xl:text-base"
                        >
                            {submitting ? '...' : post.type === 'qa' ? 'Post Answer' : 'Comment'}
                        </button>
                    </div>
                ) : (
                    <p className="text-sm text-gray-500 mb-4">Login to add a {post.type === 'qa' ? 'answer' : 'comment'}.</p>
                )}

                {/* Comment list */}
                {commentTree && 'topLevel' in commentTree && commentTree.topLevel.length === 0 ? (
                    <p className="text-gray-400 text-sm text-center py-6">
                        No {post.type === 'qa' ? 'answers' : 'comments'} yet. Be the first!
                    </p>
                ) : (
                    <div className="space-y-0">
                        {commentTree && 'topLevel' in commentTree && commentTree.topLevel.map(comment => renderComment(comment, 0))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default ForumPostDetail;
