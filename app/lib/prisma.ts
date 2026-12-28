// File: app/lib/prisma.ts
import { PrismaClient } from "@prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
};

function parseSslOption(params: URLSearchParams) {
    const rawSsl = params.get("ssl");
    if (rawSsl) {
        const trimmed = rawSsl.trim();
        if (trimmed === "false" || trimmed === "0") return undefined;
        if (trimmed === "true" || trimmed === "1") return { rejectUnauthorized: true };
        try {
            const parsed = JSON.parse(trimmed);
            if (parsed && typeof parsed === "object") return parsed;
        } catch {
            return { rejectUnauthorized: true };
        }
    }

    const sslMode = (
        params.get("ssl-mode") ||
        params.get("sslmode") ||
        params.get("sslaccept") ||
        ""
    ).toLowerCase();

    if (["required", "require", "strict", "verify_ca", "verify_identity"].includes(sslMode)) {
        return { rejectUnauthorized: true };
    }
    return undefined;
}

function createPrismaClient() {
    const raw = process.env.DATABASE_URL?.trim().replace(/^["']|["']$/g, "");
    if (!raw) {
        throw new Error("Thiếu DATABASE_URL trong .env");
    }

    const parsed = new URL(raw);
    if (parsed.protocol !== "mysql:" && parsed.protocol !== "mariadb:") {
        throw new Error(`DATABASE_URL phải bắt đầu bằng mysql:// hoặc mariadb:// (hiện là ${parsed.protocol})`);
    }

    const ssl = parseSslOption(parsed.searchParams);
    const adapter = new PrismaMariaDb({
        host: parsed.hostname,
        port: parsed.port ? Number(parsed.port) : 3306,
        user: decodeURIComponent(parsed.username),
        password: decodeURIComponent(parsed.password),
        database: decodeURIComponent(parsed.pathname.replace(/^\//, "")),
        connectionLimit: Number(process.env.DB_POOL_LIMIT || 5),
        ...(ssl ? { ssl } : {}),
    });

    return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = prisma;
}