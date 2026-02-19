import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';

interface CommentData {
    _id: string;
    user: { _id: string; name: string; email: string };
    text: string;
    createdAt: string;
}

interface ForumPostData {
    _id: string;
    content: string;
    author: { _id: string; name: string; email: string; avatar?: string };
    likes: string[];
    comments: CommentData[];
    createdAt: string;
}

const AdminForumPage: React.FC = () => {
    const [posts, setPosts] = useState<ForumPostData[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, pages: 1 });
    const [selectedPost, setSelectedPost] = useState<ForumPostData | null>(null);
    const [actionLoading, setActionLoading] = useState(false);

    const fetchPosts = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set('page', page.toString());
            params.set('limit', '20');
            if (search) params.set('search', search);

            const res = await api.get(`/admin/forum-manage?${params.toString()}`);
            if (res.data.success) {
                setPosts(res.data.data.posts);
                setPagination(res.data.data.pagination);
            }
        } catch (err) { console.error('Error fetching forum posts:', err); }
        finally { setLoading(false); }
    }, [page, search]);

    useEffect(() => { fetchPosts(); }, [fetchPosts]);
    useEffect(() => { setPage(1); }, [search]);

    const handleRemovePost = async (postId: string) => {
        if (!window.confirm('Are you sure you want to remove this post?')) return;
        setActionLoading(true);
        try {
            await api.put(`/admin/forum-manage/${postId}/moderate`, { action: 'remove_post' });
            setSelectedPost(null);
            fetchPosts();
        } catch (err) { console.error('Error removing post:', err); }
        finally { setActionLoading(false); }
    };

    const handleRemoveComment = async (postId: string, commentId: string) => {
        if (!window.confirm('Remove this comment?')) return;
        setActionLoading(true);
        try {
            const res = await api.put(`/admin/forum-manage/${postId}/moderate`, { action: 'remove_comment', commentId });
            if (res.data.success && res.data.data?.post) {
                setSelectedPost(res.data.data.post);
            }
            fetchPosts();
        } catch (err) { console.error('Error removing comment:', err); }
        finally { setActionLoading(false); }
    };

    return (
        <div className="p-6 min-h-full">
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-800">Forum Management</h1>
                <p className="text-gray-500 text-sm mt-1">Moderate forum posts and comments</p>
            </div>

            {/* Search */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
                <div className="relative max-w-md">
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input type="text" placeholder="Search forum posts..." value={search} onChange={e => setSearch(e.target.value)} className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30 focus:border-[#2d5016]" />
                </div>
            </div>

            {/* Posts List */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-20 text-gray-500">Loading posts...</div>
                ) : posts.length === 0 ? (
                    <div className="flex items-center justify-center py-20 text-gray-500">No posts found</div>
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-200">
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Content</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Author</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Likes</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Comments</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Date</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {posts.map(post => (
                                        <tr key={post._id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer" onClick={() => setSelectedPost(post)}>
                                            <td className="px-4 py-3">
                                                <div className="max-w-[300px] truncate text-gray-800">{post.content}</div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-6 h-6 rounded-full bg-[#2d5016]/10 flex items-center justify-center text-[#2d5016] text-[10px] font-bold">
                                                        {post.author?.avatar ? <img src={post.author.avatar} alt="" className="w-6 h-6 rounded-full object-cover" /> : post.author?.name?.charAt(0).toUpperCase()}
                                                    </div>
                                                    <span className="text-gray-600">{post.author?.name || '—'}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-gray-600">{post.likes?.length || 0}</td>
                                            <td className="px-4 py-3 text-gray-600">{post.comments?.length || 0}</td>
                                            <td className="px-4 py-3 text-gray-500 text-xs">{new Date(post.createdAt).toLocaleDateString()}</td>
                                            <td className="px-4 py-3">
                                                <button onClick={(e) => { e.stopPropagation(); handleRemovePost(post._id); }} disabled={actionLoading} className="text-red-500 hover:text-red-700 text-xs font-medium">
                                                    Remove
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50">
                            <span className="text-xs text-gray-500">Showing {(page - 1) * 20 + 1} to {Math.min(page * 20, pagination.total)} of {pagination.total}</span>
                            <div className="flex gap-1">
                                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1 text-xs rounded border disabled:opacity-40 hover:bg-gray-100">Prev</button>
                                <span className="px-3 py-1 text-xs text-gray-600">Page {page} of {pagination.pages}</span>
                                <button disabled={page >= pagination.pages} onClick={() => setPage(p => p + 1)} className="px-3 py-1 text-xs rounded border disabled:opacity-40 hover:bg-gray-100">Next</button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Post Detail Modal */}
            {selectedPost && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setSelectedPost(null)}>
                    <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-2xl">
                            <h2 className="text-lg font-bold text-gray-800">Forum Post Detail</h2>
                            <button onClick={() => setSelectedPost(null)} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
                        </div>
                        <div className="p-6 space-y-5">
                            {/* Post Content */}
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <div className="w-8 h-8 rounded-full bg-[#2d5016]/10 flex items-center justify-center text-[#2d5016] font-bold text-xs">
                                        {selectedPost.author?.avatar ? <img src={selectedPost.author.avatar} alt="" className="w-8 h-8 rounded-full object-cover" /> : selectedPost.author?.name?.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                        <div className="text-sm font-medium">{selectedPost.author?.name}</div>
                                        <div className="text-xs text-gray-400">{selectedPost.author?.email} • {new Date(selectedPost.createdAt).toLocaleString()}</div>
                                    </div>
                                </div>
                                <p className="text-gray-700 text-sm whitespace-pre-wrap bg-gray-50 rounded-lg p-3">{selectedPost.content}</p>
                                <div className="flex gap-3 mt-2 text-xs text-gray-500">
                                    <span>❤️ {selectedPost.likes?.length || 0} likes</span>
                                    <span>💬 {selectedPost.comments?.length || 0} comments</span>
                                </div>
                            </div>

                            {/* Comments */}
                            {selectedPost.comments && selectedPost.comments.length > 0 && (
                                <div>
                                    <h4 className="text-sm font-semibold text-gray-700 mb-2">Comments</h4>
                                    <div className="space-y-2 max-h-64 overflow-y-auto">
                                        {selectedPost.comments.map((comment) => (
                                            <div key={comment._id} className="flex items-start justify-between p-2 bg-gray-50 rounded text-xs gap-2">
                                                <div className="flex-1">
                                                    <span className="font-medium">{comment.user?.name || 'Unknown'}</span>
                                                    <span className="text-gray-400 ml-2">{new Date(comment.createdAt).toLocaleDateString()}</span>
                                                    <p className="text-gray-600 mt-1">{comment.text}</p>
                                                </div>
                                                <button
                                                    onClick={() => handleRemoveComment(selectedPost._id, comment._id)}
                                                    disabled={actionLoading}
                                                    className="text-red-500 hover:text-red-700 flex-shrink-0 font-medium"
                                                >
                                                    Remove
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Actions */}
                            <div className="flex gap-2 pt-2 border-t border-gray-200">
                                <button onClick={() => handleRemovePost(selectedPost._id)} disabled={actionLoading} className="px-3 py-2 bg-red-600 text-white rounded-lg text-xs font-medium hover:bg-red-700 disabled:opacity-50">
                                    🗑 Remove Entire Post
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminForumPage;
