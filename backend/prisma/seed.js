import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const adminPasswordHash = await bcrypt.hash('Admin@12345', 12);

  await prisma.user.upsert({
    where: { email: 'admin@bizleap.in' },
    update: {},
    create: {
      name: 'BizLeap Admin',
      email: 'admin@bizleap.in',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  });

  console.log('Seed completed: ensured admin@bizleap.in account exists (no demo leads created).');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
