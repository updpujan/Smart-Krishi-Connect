import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { ForumPost } from '../../types';
import { useAuth } from '../../context/AuthContext';

const ForumMyPosts: React.FC = () => {
    const [posts, setPosts] = useState<ForumPost[]>([]);
    const [loading, setLoading] = useState(true);
    const { isAuthenticated } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        const fetchMyPosts = async () => {
            try {
                const response = await api.get('/forum/my-posts');
                if (response.data.success) {
                    setPosts(response.data.data);
                }
            } catch (error) {
                console.error('Error fetching my posts:', error);
            } finally {
                setLoading(false);
            }
        };
        if (isAuthenticated) fetchMyPosts();
        else setLoading(false);
    }, [isAuthenticated]);

    if (!isAuthenticated) {
        return (
            <div className="p-8 text-center">
                <p className="text-gray-500">Please login to see your posts.</p>
            </div>
        );
    }

    const getTypeBadge = (type: string) => {
        const styles: Record<string, string> = {
            qa: 'bg-blue-100 text-blue-700',
            discussion: 'bg-purple-100 text-purple-700',
            article: 'bg-amber-100 text-amber-700',
        };
        const labels: Record<string, string> = { qa: 'Q/A', discussion: 'Discussion', article: 'Article' };
        return (
            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${styles[type] || 'bg-gray-100 text-gray-700'}`}>
                {labels[type] || type}
            </span>
        );
    };

    return (
        <div className="p-6 max-w-5xl mx-auto">
            <div className="flex items-center justify-between mb-6">
                <h1 className="text-2xl font-bold text-[#2d5016]">My Posts</h1>
                <button
                    onClick={() => navigate('/community/create')}
                    className="bg-[#2d5016] text-white px-5 py-2.5 rounded-lg font-medium hover:bg-[#4a7c2a] transition-colors flex items-center gap-2"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    New Post
                </button>
            </div>

            {loading ? (
                <div className="text-center py-16 text-gray-500">Loading your posts...</div>
            ) : posts.length === 0 ? (
                <div className="text-center py-16">
                    <p className="text-gray-500 text-lg">You haven't created any posts yet.</p>
                    <p className="text-gray-400 text-sm mt-1">Start a conversation or ask a question!</p>
                </div>
            ) : (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <table className="w-full">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Post</th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase w-20">Type</th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase w-20">Views</th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase w-24">Comments</th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase w-20">Votes</th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase w-28">Date</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {posts.map((post) => (
                                <tr
                                    key={post._id}
                                    onClick={() => navigate(`/community/post/${post._id}`)}
                                    className="hover:bg-gray-50 cursor-pointer transition-colors"
                                >
                                    <td className="px-4 py-3">
                                        <div className="font-medium text-gray-800 text-sm truncate max-w-md">{post.title}</div>
                                        <div className="flex gap-1 mt-1">
                                            {post.tags?.slice(0, 3).map((tag, idx) => (
                                                <span key={idx} className="px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded text-[10px]">{tag}</span>
                                            ))}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-center">{getTypeBadge(post.type)}</td>
                                    <td className="px-4 py-3 text-center">
                                        <span className="text-sm font-medium text-gray-600">{post.views}</span>
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                        <span className="text-sm font-medium text-gray-600">{post.commentCount}</span>
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                        <span className={`text-sm font-bold ${post.voteScore > 0 ? 'text-[#2d5016]' : post.voteScore < 0 ? 'text-red-500' : 'text-gray-400'}`}>
                                            {post.voteScore > 0 ? '+' : ''}{post.voteScore}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-center text-xs text-gray-500">
                                        {new Date(post.createdAt).toLocaleDateString()}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default ForumMyPosts;
