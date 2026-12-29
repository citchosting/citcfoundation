import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../../generated/prisma/client.js';
import { loadConfig } from '@citcf/config';

let prismaInstance: PrismaClient | undefined;

export function getPrisma(): PrismaClient {
  if (prismaInstance) return prismaInstance;
  const config = loadConfig();
  const adapter = new PrismaPg({ connectionString: config.DATABASE_URL });
  prismaInstance = new PrismaClient({ adapter });
  return prismaInstance;
}

export async function disconnectPrisma(): Promise<void> {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = undefined;
  }
}
