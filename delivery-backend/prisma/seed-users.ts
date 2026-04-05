import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  console.log('Seeding users...');

  const hashedPassword = await bcrypt.hash('Test1234!', 12);

  const users = [
    { email: 'driver1@delivery.com', password: hashedPassword, fullName: 'Alex Rivera', phone: '+1-555-0101' },
    { email: 'driver2@delivery.com', password: hashedPassword, fullName: 'Sam Chen', phone: '+1-555-0102' },
    { email: 'driver3@delivery.com', password: hashedPassword, fullName: 'Jordan Lee', phone: '+1-555-0103' },
    { email: 'driver4@delivery.com', password: hashedPassword, fullName: 'Oriel Ree', phone: '+1-555-0103' },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: { password: user.password, fullName: user.fullName, phone: user.phone },
      create: user,
    });
    console.log(`  ✓ ${user.email} (${user.fullName})`);
  }

  console.log('\nUsers seeded!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
