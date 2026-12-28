import { prisma } from "../config/db";

export const systemRepository = {
  getLimit() {
    return prisma.systemLimit.findUnique({ where: { id: 1 } });
  },
  getSetting() {
    return prisma.systemSetting.findUnique({ where: { id: 1 } });
  },
  async writeAuditLog(params: {
    actorId?: string | null;
    action: string;
    entity: string;
    before?: unknown;
    after?: unknown;
    ip?: string;
  }) {
    return prisma.auditLog.create({
      data: {
        actorId: params.actorId ?? null,
        action: params.action,
        entity: params.entity,
        before: params.before as any,
        after: params.after as any,
        ip: params.ip,
      },
    });
  },
};
