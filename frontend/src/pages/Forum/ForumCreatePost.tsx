import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

const ForumCreatePost: React.FC = () => {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [type, setType] = useState('');
    const [tagInput, setTagInput] = useState('');
    const [tags, setTags] = useState<string[]>([]);
    const [files, setFiles] = useState<File[]>([]);
    const [showTags, setShowTags] = useState(false);
    const [showAttachments, setShowAttachments] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const { isAuthenticated } = useAuth();
    const navigate = useNavigate();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleAddTag = () => {
        const tag = tagInput.trim().toLowerCase();
        if (tag && !tags.includes(tag) && tags.length < 10) {
            setTags([...tags, tag]);
            setTagInput('');
        }
    };

    const handleRemoveTag = (tagToRemove: string) => {
        setTags(tags.filter(t => t !== tagToRemove));
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            handleAddTag();
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFiles = Array.from(e.target.files || []);
        const validFiles = selectedFiles.filter(f =>
            f.type.startsWith('image/') || f.type.startsWith('video/')
        );
        if (validFiles.length + files.length > 10) {
            showErrorToast('Maximum 10 files allowed.');
            return;
        }
        setFiles(prev => [...prev, ...validFiles]);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleRemoveFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!title.trim()) { showErrorToast('Please enter a title.'); return; }
        if (!description.trim()) { showErrorToast('Please enter a description.'); return; }
        if (!type) { showErrorToast('Please select a post type.'); return; }

        setIsSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('title', title.trim());
            formData.append('description', description.trim());
            formData.append('type', type);
            tags.forEach(tag => formData.append('tags', tag));
            files.forEach(file => formData.append('attachments', file));

            const response = await api.post('/forum', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            if (response.data.success) {
                showSuccessToast('Post published successfully.');
                navigate(`/community/post/${response.data.data._id}`);
            }
        } catch (err: any) {
            showErrorToast(err.response?.data?.message || 'Failed to create post.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const getFilePreview = (file: File) => {
        if (file.type.startsWith('image/')) {
            return URL.createObjectURL(file);
        }
        return null;
    };

    const formatFileSize = (bytes: number) => {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    if (!isAuthenticated) {
        return (
            <div className="p-8 text-center">
                <p className="text-gray-500">Please login to create a post.</p>
            </div>
        );
    }

    return (
        <div className="page-shell 2xl:py-8">
            <h1 className="mb-6 text-2xl font-bold text-[#2d5016] 2xl:text-3xl">Create New Post</h1>

            <form onSubmit={handleSubmit} className="space-y-5 rounded-xl border border-gray-200 bg-white p-6 shadow-sm 2xl:p-8">
                {/* Post Type */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Post Type <span className="text-red-500">*</span>
                    </label>
                    <div className="grid gap-3 md:grid-cols-3">
                        <button
                            type="button"
                            onClick={() => setType(type === 'qa' ? '' : 'qa')}
                            className={`px-4 py-2.5 rounded-lg border-2 text-sm font-medium transition-all 2xl:text-base ${
                                type === 'qa'
                                    ? 'border-[#2d5016] bg-[#2d5016]/10 text-[#2d5016]'
                                    : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                            }`}
                        >
                            💡 Q/A
                        </button>
                        <button
                            type="button"
                            onClick={() => setType(type === 'discussion' ? '' : 'discussion')}
                            className={`px-4 py-2.5 rounded-lg border-2 text-sm font-medium transition-all 2xl:text-base ${
                                type === 'discussion'
                                    ? 'border-[#2d5016] bg-[#2d5016]/10 text-[#2d5016]'
                                    : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                            }`}
                        >
                            💬 Discussion
                        </button>
                        <button
                            type="button"
                            onClick={() => setType(type === 'article' ? '' : 'article')}
                            className={`px-4 py-2.5 rounded-lg border-2 text-sm font-medium transition-all 2xl:text-base ${
                                type === 'article'
                                    ? 'border-[#2d5016] bg-[#2d5016]/10 text-[#2d5016]'
                                    : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                            }`}
                        >
                            📝 Article
                        </button>
                    </div>
                    <div className="text-xs text-gray-400 mt-1.5">
                        {type === 'qa' && '💡 Others can answer your question. You can mark the best answer as a solution.'}
                        {type === 'discussion' && '💬 Open conversation for community input.'}
                        {type === 'article' && '📝 Share insights, tutorials, or experiences.'}
                        {!type && 'Select a post type to continue.'}
                    </div>
                </div>

                {/* Title */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Title <span className="text-red-500">*</span>
                    </label>
                    <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Enter a descriptive title..."
                        className="w-full rounded-lg border border-gray-200 px-4 py-2.5 text-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30 2xl:text-base"
                        maxLength={200}
                    />
                    <p className="text-xs text-gray-400 mt-1">{title.length}/200 characters</p>
                </div>

                {/* Description */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Description <span className="text-red-500">*</span>
                    </label>
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Write your post content here..."
                        className="w-full resize-none rounded-lg border border-gray-200 px-4 py-3 text-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30 2xl:text-base"
                        rows={10}
                    />
                </div>

                <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/70 p-4">
                    <p className="text-sm font-medium text-gray-700">Add optional extras only if you want</p>
                    <p className="mt-1 text-xs text-gray-500">Only post type, title, and description are required to publish.</p>

                    <div className="mt-4 flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={() => setShowAttachments((current) => !current)}
                            className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
                        >
                            {showAttachments ? 'Hide Attachments' : `Add Attachment${files.length ? ` (${files.length})` : ''}`}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowTags((current) => !current)}
                            className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
                        >
                            {showTags ? 'Hide Tags' : `Add Tags${tags.length ? ` (${tags.length})` : ''}`}
                        </button>
                    </div>
                </div>

                {/* File Uploads */}
                {showAttachments && (
                    <div className="rounded-xl border border-gray-200 p-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                            Attachments
                            <span className="text-gray-400 font-normal ml-1">(images & videos, max 10 files, 50MB each)</span>
                        </label>

                        {/* Upload button */}
                        <div
                            onClick={() => fileInputRef.current?.click()}
                            className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer hover:border-[#2d5016] hover:bg-green-50/30 transition-colors"
                        >
                            <svg className="w-8 h-8 text-gray-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            <p className="text-sm text-gray-500">Click to upload images or videos</p>
                            <p className="text-xs text-gray-400 mt-1">JPG, PNG, GIF, WEBP, MP4, MOV, AVI, MKV, WEBM</p>
                        </div>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*,video/*"
                            multiple
                            onChange={handleFileSelect}
                            className="hidden"
                        />

                        {/* File previews */}
                        {files.length > 0 && (
                            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                                {files.map((file, idx) => (
                                    <div key={idx} className="relative group border border-gray-200 rounded-lg overflow-hidden bg-gray-50">
                                        {file.type.startsWith('image/') ? (
                                            <img
                                                src={getFilePreview(file)!}
                                                alt={file.name}
                                                className="w-full h-28 object-cover"
                                            />
                                        ) : (
                                            <div className="w-full h-28 flex flex-col items-center justify-center text-gray-400">
                                                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                                </svg>
                                                <span className="text-[10px] mt-1">Video</span>
                                            </div>
                                        )}
                                        <div className="px-2 py-1.5 bg-white border-t border-gray-100">
                                            <p className="text-[10px] text-gray-500 truncate">{file.name}</p>
                                            <p className="text-[10px] text-gray-400">{formatFileSize(file.size)}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveFile(idx)}
                                            className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                                        >
                                            ×
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                        <p className="text-xs text-gray-400 mt-1">{files.length}/10 files attached</p>
                    </div>
                )}

                {/* Tags */}
                {showTags && (
                    <div className="rounded-xl border border-gray-200 p-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Tags</label>
                        <div className="flex gap-2 mb-2 flex-wrap">
                            {tags.map((tag) => (
                                <span
                                    key={tag}
                                    className="px-2.5 py-1 bg-[#2d5016]/10 text-[#2d5016] rounded-full text-xs font-medium flex items-center gap-1"
                                >
                                    {tag}
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveTag(tag)}
                                        className="hover:text-red-500 transition-colors ml-0.5"
                                    >
                                        ×
                                    </button>
                                </span>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={tagInput}
                                onChange={(e) => setTagInput(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder="Type a tag and press Enter..."
                                className="flex-1 rounded-lg border border-gray-200 px-4 py-2.5 text-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30 2xl:text-base"
                                maxLength={30}
                            />
                            <button
                                type="button"
                                onClick={handleAddTag}
                                disabled={!tagInput.trim()}
                                className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm transition-colors hover:bg-gray-50 disabled:opacity-40 2xl:text-base"
                            >
                                Add
                            </button>
                        </div>
                        <p className="text-xs text-gray-400 mt-1">{tags.length}/10 tags. Press Enter or comma to add.</p>
                    </div>
                )}

                {/* Submit */}
                <div className="flex justify-end gap-3 pt-2">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="rounded-lg border border-gray-200 px-5 py-2.5 text-sm text-gray-600 transition-colors hover:bg-gray-50 2xl:text-base"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={isSubmitting || !title.trim() || !description.trim() || !type}
                        className="rounded-lg bg-[#2d5016] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#4a7c2a] disabled:cursor-not-allowed disabled:opacity-50 2xl:text-base"
                    >
                        {isSubmitting ? 'Publishing...' : 'Publish Post'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default ForumCreatePost;
