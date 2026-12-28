import { Schema, model, type Document } from "mongoose";

export interface IActivityLog extends Document {
  userId: string | null;
  action: string;
  path: string;
  deviceInfo: Record<string, unknown>;
  createdAt: Date;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    userId: { type: String, default: null, index: true },
    action: { type: String, required: true, index: true },
    path: { type: String, required: true },
    deviceInfo: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
    collection: "activity_logs",
  }
);

activityLogSchema.index({ userId: 1, createdAt: -1 });
activityLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 3600 });

export const ActivityLogModel = model<IActivityLog>("ActivityLog", activityLogSchema);
