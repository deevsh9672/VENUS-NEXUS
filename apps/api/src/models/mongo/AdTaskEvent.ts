import { Schema, model, type Document } from "mongoose";

export interface IAdTaskEvent extends Document {
  userId: string;
  adId: string;
  eventType: "IMPRESSION" | "STARTED" | "COMPLETED" | "REJECTED";
  deviceFingerprint: string;
  ip: string;
  turnstileToken: string;
  verifiedAt: Date | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

const adTaskEventSchema = new Schema<IAdTaskEvent>(
  {
    userId: { type: String, required: true, index: true },
    adId: { type: String, required: true, index: true },
    eventType: {
      type: String,
      enum: ["IMPRESSION", "STARTED", "COMPLETED", "REJECTED"],
      required: true,
    },
    deviceFingerprint: { type: String, required: true, index: true },
    ip: { type: String, required: true },
    turnstileToken: { type: String, required: true },
    verifiedAt: { type: Date, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
    collection: "ad_task_events",
  }
);

adTaskEventSchema.index({ userId: 1, createdAt: -1 });

export const AdTaskEventModel = model<IAdTaskEvent>("AdTaskEvent", adTaskEventSchema);
