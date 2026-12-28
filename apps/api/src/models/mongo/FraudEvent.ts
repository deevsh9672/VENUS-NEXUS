import { Schema, model, type Document } from "mongoose";

export type FraudEventType = "IP_MISMATCH" | "MULTI_ACCOUNT" | "VELOCITY" | "DEVICE_SHARED";
export type FraudSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface IFraudEvent extends Document {
  userId: string;
  type: FraudEventType;
  severity: FraudSeverity;
  details: Record<string, unknown>;
  createdAt: Date;
}

const fraudEventSchema = new Schema<IFraudEvent>(
  {
    userId: { type: String, required: true, index: true },
    type: {
      type: String,
      enum: ["IP_MISMATCH", "MULTI_ACCOUNT", "VELOCITY", "DEVICE_SHARED"],
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
      required: true,
      index: true,
    },
    details: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
    collection: "fraud_events",
  }
);

fraudEventSchema.index({ userId: 1, createdAt: -1 });

export const FraudEventModel = model<IFraudEvent>("FraudEvent", fraudEventSchema);
