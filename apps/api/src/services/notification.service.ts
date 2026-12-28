import { SESClient, SendEmailCommand } from "@aws-sdk/client-ses";
import { env } from "../config/env";
import { logger } from "../utils/logger";

const sesConfigured = Boolean(env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY);

const sesClient = sesConfigured
  ? new SESClient({
      region: env.AWS_REGION,
      credentials: {
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      },
    })
  : null;

export async function sendEmail(params: { to: string; subject: string; html: string }): Promise<boolean> {
  if (!sesClient) {
    logger.info({ to: params.to, subject: params.subject }, "AWS SES not configured — email logged");
    return false;
  }

  try {
    await sesClient.send(
      new SendEmailCommand({
        Source: env.AWS_SES_FROM_EMAIL,
        Destination: { ToAddresses: [params.to] },
        Message: {
          Subject: { Data: params.subject },
          Body: { Html: { Data: params.html } },
        },
      })
    );
    return true;
  } catch (err) {
    logger.error({ err: String(err), to: params.to }, "AWS SES send failed");
    return false;
  }
}
