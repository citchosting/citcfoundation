import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const rl = createInterface({ input, output });
  try {
    const emailArg = process.argv[2] ?? (await rl.question('Super Admin email: '));
    const nameArg = process.argv[3] ?? (await rl.question('Full name: '));
    const passwordArg = process.argv[4] ?? (await rl.question('Password (min 12 chars): '));

    const email = emailArg.trim().toLowerCase();
    const name = nameArg.trim();
    const password = passwordArg;

    if (!email || !email.includes('@')) {
      throw new Error('Valid email is required');
    }
    if (name.length < 2) {
      throw new Error('Name must be at least 2 characters');
    }
    if (password.length < 12) {
      throw new Error('Password must be at least 12 characters');
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new Error(`User with email ${email} already exists`);
    }

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const user = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        role: 'SUPER_ADMIN',
        isActive: true,
      },
      select: { id: true, email: true, name: true, role: true },
    });

    console.log(`Created Super Admin: ${user.email} (${user.id})`);
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('admin:create failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
