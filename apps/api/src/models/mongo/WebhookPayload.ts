import { Schema, model, type Document } from "mongoose";

export interface IWebhookPayload extends Document {
  provider: "stripe" | "paypal";
  eventId: string;
  payload: Record<string, unknown>;
  processed: boolean;
  processingError?: string | null;
  createdAt: Date;
}

const webhookPayloadSchema = new Schema<IWebhookPayload>(
  {
    provider: { type: String, enum: ["stripe", "paypal"], required: true, index: true },
    eventId: { type: String, required: true, unique: true, index: true },
    payload: { type: Schema.Types.Mixed, required: true },
    processed: { type: Boolean, default: false, index: true },
    processingError: { type: String, default: null },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
    collection: "webhook_payloads",
  }
);

webhookPayloadSchema.index({ createdAt: -1 });

export const WebhookPayloadModel = model<IWebhookPayload>("WebhookPayload", webhookPayloadSchema);
