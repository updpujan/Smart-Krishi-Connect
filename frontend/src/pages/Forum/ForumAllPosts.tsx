import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { ForumPost } from '../../types';

interface ForumAllPostsProps {
    presetType?: string;
}

const ForumAllPosts: React.FC<ForumAllPostsProps> = ({ presetType }) => {
    const [posts, setPosts] = useState<ForumPost[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [searchBy, setSearchBy] = useState('all');
    const [typeFilter, setTypeFilter] = useState(presetType || 'all');
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, pages: 1 });
    const { isAuthenticated } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        setTypeFilter(presetType || 'all');
        setPage(1);
        setSearch('');
        setSearchBy('all');
    }, [presetType]);

    const fetchPosts = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set('page', page.toString());
            params.set('limit', '15');
            if (search) {
                params.set('search', search);
                params.set('searchBy', searchBy);
            }
            if (typeFilter && typeFilter !== 'all') {
                params.set('type', typeFilter);
            }

            const response = await api.get(`/forum?${params.toString()}`);
            if (response.data.success) {
                setPosts(response.data.data.posts);
                setPagination(response.data.data.pagination);
            }
        } catch (error) {
            console.error('Error fetching posts:', error);
        } finally {
            setLoading(false);
        }
    }, [page, search, searchBy, typeFilter]);

    useEffect(() => { fetchPosts(); }, [fetchPosts]);
    useEffect(() => { setPage(1); }, [search, searchBy, typeFilter]);

    const getTypeBadge = (type: string) => {
        const styles: Record<string, string> = {
            qa: 'bg-blue-100 text-blue-700',
            discussion: 'bg-purple-100 text-purple-700',
            article: 'bg-amber-100 text-amber-700',
        };
        const labels: Record<string, string> = { qa: 'Q/A', discussion: 'Discussion', article: 'Article' };
        return (
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${styles[type] || 'bg-gray-100 text-gray-700'}`}>
                {labels[type] || type}
            </span>
        );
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

    const getAuthorName = (author: any) => {
        if (typeof author === 'object' && author) {
            return author.organizationName || author.name || 'Unknown';
        }
        return 'Unknown';
    };

    const pageTitle = presetType
        ? { qa: 'Q/A Posts', discussion: 'Discussions', article: 'Articles' }[presetType] || 'All Posts'
        : 'All Posts';

    return (
        <div className="page-shell 2xl:py-8">
            <div className="mb-6 flex items-center justify-between">
                <h1 className="text-2xl font-bold text-[#2d5016] 2xl:text-3xl">{pageTitle}</h1>
                {isAuthenticated && (
                    <button
                        onClick={() => navigate('/community/create')}
                        className="flex items-center gap-2 rounded-lg bg-[#2d5016] px-5 py-2.5 font-medium text-white transition-colors hover:bg-[#4a7c2a] 2xl:text-base"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        New Post
                    </button>
                )}
            </div>

            {/* Search and Filter Bar */}
            <div className="mb-6 rounded-xl border border-gray-200 bg-white p-4 shadow-sm 2xl:p-5">
                <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-1 flex gap-2">
                        <div className="relative flex-1">
                            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input
                                type="text"
                                placeholder="Search posts..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-4 text-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30 2xl:text-base"
                            />
                        </div>
                        <select
                            value={searchBy}
                            onChange={(e) => setSearchBy(e.target.value)}
                            className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30 2xl:text-base"
                        >
                            <option value="all">All</option>
                            <option value="title">Title</option>
                            <option value="tag">Tag</option>
                        </select>
                    </div>
                    {!presetType && (
                        <select
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value)}
                            className="min-w-[140px] rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30 2xl:text-base"
                        >
                            <option value="all">All Types</option>
                            <option value="qa">Q/A</option>
                            <option value="discussion">Discussion</option>
                            <option value="article">Article</option>
                        </select>
                    )}
                </div>
            </div>

            {/* Posts List */}
            {loading ? (
                <div className="text-center py-16 text-gray-500">Loading posts...</div>
            ) : posts.length === 0 ? (
                <div className="text-center py-16">
                    <svg className="w-16 h-16 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                    <p className="text-gray-500 text-lg">No posts found</p>
                    <p className="text-gray-400 text-sm mt-1">Be the first to start a conversation!</p>
                </div>
            ) : (
                <div className="space-y-3 2xl:space-y-4">
                    {posts.map((post) => (
                        <div
                            key={post._id}
                            onClick={() => navigate(`/community/post/${post._id}`)}
                            className="cursor-pointer rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-all hover:border-[#2d5016]/20 hover:shadow-md 2xl:p-6"
                        >
                            <div className="flex items-start gap-4">
                                {/* Vote Score */}
                                <div className="flex flex-col items-center min-w-[50px] pt-1">
                                    <span className={`text-lg font-bold 2xl:text-xl ${post.voteScore > 0 ? 'text-[#2d5016]' : post.voteScore < 0 ? 'text-red-500' : 'text-gray-400'}`}>
                                        {post.voteScore}
                                    </span>
                                    <span className="text-[10px] text-gray-400 uppercase">votes</span>
                                </div>

                                {/* Content */}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1.5">
                                        {getTypeBadge(post.type)}
                                        {post.hasSolution && (
                                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700 flex items-center gap-1">
                                                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                                </svg>
                                                Answer Available
                                            </span>
                                        )}
                                        <h2 className="truncate text-base font-semibold text-gray-800 2xl:text-xl">{post.title}</h2>
                                    </div>

                                    <p className="mb-2 line-clamp-2 text-sm text-gray-500 2xl:text-base">
                                        {post.description.replace(/<[^>]*>/g, '').substring(0, 200)}
                                    </p>

                                    <div className="flex items-center flex-wrap gap-2 mb-2">
                                        {post.tags?.slice(0, 4).map((tag, idx) => (
                                            <span key={idx} className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">
                                                {tag}
                                            </span>
                                        ))}
                                        {post.tags?.length > 4 && (
                                            <span className="text-xs text-gray-400">+{post.tags.length - 4} more</span>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-4 text-xs text-gray-400 2xl:text-sm">
                                        <span className="flex items-center gap-1">
                                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                            </svg>
                                            {getAuthorName(post.author)}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                            </svg>
                                            {post.commentCount} {post.type === 'qa' ? 'answers' : 'comments'}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                            </svg>
                                            {post.views} views
                                        </span>
                                        <span>{formatDate(post.createdAt)}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Best Solution for Q/A posts */}
                            {post.type === 'qa' && post.bestSolution && (
                                <div className="mt-3 ml-[66px] border-t border-gray-100 pt-3">
                                    <div className="rounded-lg border border-green-200 bg-green-50 p-3 2xl:p-4">
                                        <div className="flex items-start gap-2.5">
                                            <div className="flex-shrink-0 mt-0.5">
                                                <svg className="w-4.5 h-4.5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                                </svg>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="text-xs font-semibold text-green-700">Solution</span>
                                                    <span className="text-[10px] text-green-600/70">
                                                        by {getAuthorName(post.bestSolution.user)}
                                                    </span>
                                                    {post.bestSolution.voteScore !== 0 && (
                                                        <span className={`text-[10px] font-bold ${post.bestSolution.voteScore > 0 ? 'text-green-700' : 'text-red-500'}`}>
                                                            {post.bestSolution.voteScore > 0 ? '+' : ''}{post.bestSolution.voteScore} votes
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-sm text-gray-700 line-clamp-2">
                                                    {post.bestSolution.text}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Pagination */}
            {pagination.pages > 1 && (
                <div className="flex items-center justify-between mt-6 bg-white rounded-xl shadow-sm border border-gray-200 px-4 py-3">
                    <span className="text-xs text-gray-500">
                        Showing {(page - 1) * 15 + 1} to {Math.min(page * 15, pagination.total)} of {pagination.total}
                    </span>
                    <div className="flex gap-1">
                        <button
                            disabled={page === 1}
                            onClick={() => setPage(p => p - 1)}
                            className="px-3 py-1.5 text-xs rounded-lg border disabled:opacity-40 hover:bg-gray-100 transition-colors"
                        >
                            Previous
                        </button>
                        <span className="px-3 py-1.5 text-xs text-gray-600">
                            Page {page} of {pagination.pages}
                        </span>
                        <button
                            disabled={page >= pagination.pages}
                            onClick={() => setPage(p => p + 1)}
                            className="px-3 py-1.5 text-xs rounded-lg border disabled:opacity-40 hover:bg-gray-100 transition-colors"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ForumAllPosts;
