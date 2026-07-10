import { Schema, model } from 'mongoose';

const ActivitySchema = new Schema(
  {
    action: {
      type: String,
      required: true,
      enum: [
        'USER_JOINED',
        'USER_LEFT',
        'EDITED_DOCUMENT',
        'CREATED_WORKSPACE',
        'DELETED_WORKSPACE',
        'CREATED_DOCUMENT',
        'DELETED_DOCUMENT',
        'CHAT_MESSAGE',
      ],
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    workspace: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    document: {
      id: {
        type: Schema.Types.ObjectId,
        ref: 'Document',
      },
      title: {
        type: String,
      },
    },
    metadata: {
      type: Schema.Types.Mixed,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc: any, ret: any) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const ActivityModel = model('Activity', ActivitySchema);
