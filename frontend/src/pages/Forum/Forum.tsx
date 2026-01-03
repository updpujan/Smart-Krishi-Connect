import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { ForumPost } from '../../types';
import ReportButton from '../../components/Report/ReportButton';

const Forum: React.FC = () => {
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [newPostContent, setNewPostContent] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [commentTexts, setCommentTexts] = useState<{ [key: string]: string }>({});
  const [isCommenting, setIsCommenting] = useState<{ [key: string]: boolean }>({});
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    fetchPosts();
  }, []);

  const fetchPosts = async () => {
    try {
      const response = await api.get('/forum');
      if (response.data.success) {
        setPosts(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching posts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      alert('Please login to create a post');
      return;
    }

    if (!newPostContent.trim()) {
      alert('Please enter some content');
      return;
    }

    setIsPosting(true);
    try {
      const response = await api.post('/forum', { content: newPostContent });
      if (response.data.success) {
        setNewPostContent('');
        fetchPosts();
      }
    } catch (error: any) {
      console.error('Error creating post:', error);
      alert(error.response?.data?.message || 'Failed to create post');
    } finally {
      setIsPosting(false);
    }
  };

  const handleLike = async (postId: string) => {
    if (!isAuthenticated) {
      alert('Please login to like posts');
      return;
    }

    try {
      const response = await api.post(`/forum/${postId}/like`);
      if (response.data.success) {
        fetchPosts();
      }
    } catch (error: any) {
      console.error('Error liking post:', error);
      alert(error.response?.data?.message || 'Failed to like post');
    }
  };

  const handleAddComment = async (postId: string) => {
    if (!isAuthenticated) {
      alert('Please login to comment');
      return;
    }

    const commentText = commentTexts[postId];
    if (!commentText || !commentText.trim()) {
      alert('Please enter a comment');
      return;
    }

    setIsCommenting({ ...isCommenting, [postId]: true });
    try {
      const response = await api.post(`/forum/${postId}/comment`, { text: commentText });
      if (response.data.success) {
        setCommentTexts({ ...commentTexts, [postId]: '' });
        fetchPosts();
      }
    } catch (error: any) {
      console.error('Error adding comment:', error);
      alert(error.response?.data?.message || 'Failed to add comment');
    } finally {
      setIsCommenting({ ...isCommenting, [postId]: false });
    }
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    if (!isAuthenticated) {
      return;
    }

    if (!window.confirm('Are you sure you want to delete this comment?')) {
      return;
    }

    try {
      const response = await api.delete(`/forum/${postId}/comment/${commentId}`);
      if (response.data.success) {
        fetchPosts();
      }
    } catch (error: any) {
      console.error('Error deleting comment:', error);
      alert(error.response?.data?.message || 'Failed to delete comment');
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!isAuthenticated) {
      return;
    }

    if (!window.confirm('Are you sure you want to delete this post?')) {
      return;
    }

    try {
      const response = await api.delete(`/forum/${postId}`);
      if (response.data.success) {
        fetchPosts();
      }
    } catch (error: any) {
      console.error('Error deleting post:', error);
      alert(error.response?.data?.message || 'Failed to delete post');
    }
  };

  const isLiked = (post: ForumPost) => {
    if (!isAuthenticated || !user) return false;
    return Array.isArray(post.likes)
      ? post.likes.some((like) => 
          typeof like === 'string' ? like === user._id : like._id === user._id
        )
      : false;
  };

  const getAuthorName = (author: any) => {
    if (typeof author === 'object' && author) {
      return author.organizationName || author.name || 'Unknown';
    }
    return 'Unknown';
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  if (loading) {
    return <div className="text-center py-16 text-gray-600">Loading...</div>;
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-[#2d5016] text-3xl font-bold mb-4">Community Forum</h1>
        {!isAuthenticated && (
          <div className="bg-blue-50 border border-blue-200 rounded p-4 text-center">
            <p>
              Please <Link to="/login" className="text-[#2d5016] font-medium hover:underline">login</Link> to post and interact with the community
            </p>
          </div>
        )}
      </div>

      {isAuthenticated && (
        <div className="bg-white p-6 rounded-lg shadow-md mb-8">
          <form onSubmit={handleCreatePost}>
            <textarea
              value={newPostContent}
              onChange={(e) => setNewPostContent(e.target.value)}
              placeholder="What's on your mind?"
              className="w-full p-4 border border-gray-300 rounded mb-4 resize-none focus:outline-none focus:ring-2 focus:ring-[#2d5016]"
              rows={4}
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isPosting || !newPostContent.trim()}
                className="bg-[#2d5016] text-white px-6 py-2 rounded transition-colors hover:bg-[#4a7c2a] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isPosting ? 'Posting...' : 'Post'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="flex flex-col gap-6">
        {posts.length === 0 ? (
          <div className="text-center py-16 text-gray-600">No posts yet. Be the first to post!</div>
        ) : (
          posts.map((post) => (
            <div key={post._id} className="bg-white p-6 rounded-lg shadow-md">
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#2d5016] rounded-full flex items-center justify-center text-white font-semibold">
                    {getAuthorName(post.author)?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-800">
                      {getAuthorName(post.author)}
                    </h3>
                    <p className="text-sm text-gray-500">{formatDate(post.createdAt)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <ReportButton
                    referenceType="post"
                    referenceId={post._id}
                    reportedUser={typeof post.author === 'object' ? post.author._id : post.author}
                    variant="icon"
                  />
                  {isAuthenticated && user && (
                    (typeof post.author === 'object' && post.author._id === user._id) || 
                    (typeof post.author === 'string' && post.author === user._id) ? (
                      <button
                        onClick={() => handleDeletePost(post._id)}
                        className="text-red-500 hover:text-red-700 text-sm"
                      >
                        Delete
                      </button>
                    ) : null
                  )}
                </div>
              </div>

              <p className="text-gray-700 mb-4 whitespace-pre-wrap">{post.content}</p>

              <div className="flex items-center gap-6 mb-4 pb-4 border-b border-gray-200">
                <button
                  onClick={() => handleLike(post._id)}
                  disabled={!isAuthenticated}
                  className={`flex items-center gap-2 transition-colors ${
                    isLiked(post)
                      ? 'text-red-500 hover:text-red-600'
                      : 'text-gray-500 hover:text-gray-700'
                  } ${!isAuthenticated ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <svg
                    className="w-5 h-5"
                    fill={isLiked(post) ? 'currentColor' : 'none'}
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                    />
                  </svg>
                  <span>
                    {Array.isArray(post.likes) ? post.likes.length : 0} Like
                    {Array.isArray(post.likes) && post.likes.length !== 1 ? 's' : ''}
                  </span>
                </button>
                <span className="text-gray-500">
                  {post.comments.length} Comment{post.comments.length !== 1 ? 's' : ''}
                </span>
              </div>

              {isAuthenticated && (
                <div className="mb-4">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={commentTexts[post._id] || ''}
                      onChange={(e) => setCommentTexts({ ...commentTexts, [post._id]: e.target.value })}
                      placeholder="Write a comment..."
                      className="flex-1 px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#2d5016]"
                      onKeyPress={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleAddComment(post._id);
                        }
                      }}
                    />
                    <button
                      onClick={() => handleAddComment(post._id)}
                      disabled={isCommenting[post._id] || !commentTexts[post._id]?.trim()}
                      className="bg-[#2d5016] text-white px-4 py-2 rounded transition-colors hover:bg-[#4a7c2a] disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isCommenting[post._id] ? '...' : 'Comment'}
                    </button>
                  </div>
                </div>
              )}

              {post.comments.length > 0 && (
                <div className="space-y-3 mt-4">
                  {post.comments.map((comment) => (
                    <div key={comment._id} className="bg-gray-50 p-3 rounded">
                      <div className="flex justify-between items-start mb-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-gray-800">
                            {getAuthorName(comment.user)}
                          </span>
                          <span className="text-xs text-gray-500">
                            {formatDate(comment.createdAt)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <ReportButton
                            referenceType="comment"
                            referenceId={comment._id}
                            reportedUser={typeof comment.user === 'object' ? comment.user._id : comment.user}
                            variant="icon"
                            className="text-xs"
                          />
                          {isAuthenticated && user && (
                            (typeof comment.user === 'object' && comment.user._id === user._id) ||
                            (typeof comment.user === 'string' && comment.user === user._id) ? (
                              <button
                                onClick={() => handleDeleteComment(post._id, comment._id)}
                                className="text-red-500 hover:text-red-700 text-xs"
                              >
                                Delete
                              </button>
                            ) : null
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-gray-700">{comment.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Forum;

