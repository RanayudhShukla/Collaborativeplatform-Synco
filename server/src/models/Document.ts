import { Schema, model } from 'mongoose';

const CRDTPositionSchema = new Schema(
  {
    pos: {
      type: [Number],
      required: true,
    },
    siteId: {
      type: String,
      required: true,
    },
  },
  { _id: false }
);

const CRDTCharSchema = new Schema(
  {
    char: {
      type: String,
      required: true,
    },
    position: {
      type: CRDTPositionSchema,
      required: true,
    },
  },
  { _id: false }
);

const DocumentVersionSchema = new Schema(
  {
    versionId: {
      type: String,
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const DocumentSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, 'Document title is required'],
      trim: true,
    },
    content: {
      type: String,
      default: '',
    },
    crdtState: {
      type: [CRDTCharSchema],
      default: [],
    },
    workspace: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    versions: {
      type: [DocumentVersionSchema],
      default: [],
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

export const DocumentModel = model('Document', DocumentSchema);
