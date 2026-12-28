import { prisma } from "../config/db";

export const adRepository = {
  listActiveTasks() {
    return prisma.adTask.findMany({ where: { isActive: true }, orderBy: { createdAt: "asc" } });
  },
  findTaskById(id: string) {
    return prisma.adTask.findUnique({ where: { id } });
  },
  getOrCreateProgress(userId: string, date: string, adsLimit: number) {
    return prisma.adProgress.upsert({
      where: { userId_date: { userId, date } },
      update: {},
      create: { userId, date, adsCompleted: 0, adsLimit, earnedToday: "0.00" },
    });
  },
  listRecentProgress(userId: string, days = 30) {
    return prisma.adProgress.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: days,
    });
  },
};
