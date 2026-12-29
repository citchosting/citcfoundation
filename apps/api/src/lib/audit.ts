import type { Prisma } from '../../../../generated/prisma/client.js';
import { getPrisma } from '../db.js';

export interface AuditInput {
  userId?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  summary: string;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
}

export async function recordAuditLog(input: AuditInput): Promise<void> {
  const prisma = getPrisma();
  await prisma.auditLog.create({
    data: {
      userId: input.userId ?? null,
      action: input.action,
      resource: input.resource,
      resourceId: input.resourceId ?? null,
      summary: input.summary,
      before: (input.before as Prisma.InputJsonValue | undefined) ?? undefined,
      after: (input.after as Prisma.InputJsonValue | undefined) ?? undefined,
      ip: input.ip ?? null,
    },
  });
}
