import mongoose, { Document, Schema } from 'mongoose';

export interface IForumComment extends Document {
  user: mongoose.Types.ObjectId;
  text: string;
  parentComment: mongoose.Types.ObjectId | null;
  depth: number;
  upvotes: mongoose.Types.ObjectId[];
  downvotes: mongoose.Types.ObjectId[];
  isDeleted: boolean;
  deletedBy?: mongoose.Types.ObjectId | null;
  deletedAt?: Date | null;
  deletedReason?: string | null;
  isSolution: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IForumPost extends Document {
  title: string;
  description: string;
  author: mongoose.Types.ObjectId;
  type: 'qa' | 'discussion' | 'article';
  tags: string[];
  attachments: { url: string; type: 'image' | 'video'; originalName: string }[];
  upvotes: mongoose.Types.ObjectId[];
  downvotes: mongoose.Types.ObjectId[];
  viewedBy: mongoose.Types.ObjectId[];
  isDeleted: boolean;
  isDisabled: boolean;
  disabledBy: mongoose.Types.ObjectId | null;
  disabledAt: Date | null;
  disabledReason: string | null;
  deletedBy: mongoose.Types.ObjectId | null;
  deletedAt: Date | null;
  deletionReason: string | null;
  comments: IForumComment[];
  createdAt: Date;
  updatedAt: Date;
}

const forumCommentSchema = new Schema<IForumComment>({
  user: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  text: {
    type: String,
    required: true,
    trim: true,
  },
  parentComment: {
    type: Schema.Types.ObjectId,
    default: null,
  },
  depth: {
    type: Number,
    default: 0,
    min: 0,
    max: 3,
  },
  upvotes: [{
    type: Schema.Types.ObjectId,
    ref: 'User',
  }],
  downvotes: [{
    type: Schema.Types.ObjectId,
    ref: 'User',
  }],
  isDeleted: {
    type: Boolean,
    default: false,
  },
  deletedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  deletedAt: {
    type: Date,
    default: null,
  },
  deletedReason: {
    type: String,
    trim: true,
    default: null,
  },
  isSolution: {
    type: Boolean,
    default: false,
  },
}, {
  timestamps: true,
});

const forumPostSchema = new Schema<IForumPost>({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    required: true,
  },
  author: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  type: {
    type: String,
    enum: ['qa', 'discussion', 'article'],
    required: true,
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true,
  }],
  attachments: [{
    url: { type: String, required: true },
    type: { type: String, enum: ['image', 'video'], required: true },
    originalName: { type: String, required: true },
  }],
  upvotes: [{
    type: Schema.Types.ObjectId,
    ref: 'User',
  }],
  downvotes: [{
    type: Schema.Types.ObjectId,
    ref: 'User',
  }],
  viewedBy: [{
    type: Schema.Types.ObjectId,
    ref: 'User',
  }],
  isDeleted: {
    type: Boolean,
    default: false,
  },
  isDisabled: {
    type: Boolean,
    default: false,
  },
  disabledBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  disabledAt: {
    type: Date,
    default: null,
  },
  disabledReason: {
    type: String,
    trim: true,
    default: null,
  },
  deletedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  deletedAt: {
    type: Date,
    default: null,
  },
  deletionReason: {
    type: String,
    trim: true,
    default: null,
  },
  comments: [forumCommentSchema],
}, {
  timestamps: true,
});

// Index for search
forumPostSchema.index({ title: 'text', tags: 'text' });
forumPostSchema.index({ type: 1, isDeleted: 1 });
forumPostSchema.index({ author: 1 });

const ForumPost = mongoose.model<IForumPost>('ForumPost', forumPostSchema);

export default ForumPost;
