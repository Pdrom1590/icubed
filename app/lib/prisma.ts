// File: app/lib/prisma.ts
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.DATABASE_URL_POOLED,
  ]
    .map((v) => v?.trim().replace(/^["']|["']$/g, ""))
    .filter((v): v is string => Boolean(v));

  const connectionString = candidates.find((v) =>
    /^postgres(ql)?:\/\//i.test(v)
  );

  if (!connectionString) {
    throw new Error(
      "Thiếu chuỗi kết nối PostgreSQL trực tiếp (postgres:// hoặc postgresql://) trong DATABASE_URL / POSTGRES_URL / DATABASE_URL_POOLED."
    );
  }

  const adapter = new PrismaPg({
    connectionString,
    max: Number(process.env.DB_POOL_LIMIT || 5),
  });

  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}