import { Schema, model } from 'mongoose';

const NotificationSchema = new Schema(
  {
    recipient: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sender: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      required: true,
      enum: ['WORKSPACE_INVITE', 'MENTION', 'DOCUMENT_UPDATED'],
    },
    workspace: {
      id: {
        type: Schema.Types.ObjectId,
        ref: 'Workspace',
      },
      name: {
        type: String,
      },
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
    read: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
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

export const NotificationModel = model('Notification', NotificationSchema);
