import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  console.log('Seeding database...');

  // Clean existing data
  await prisma.package.deleteMany();
  await prisma.deliveryStop.deleteMany();
  await prisma.job.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();

  const hashedPassword = await bcrypt.hash('Test1234!', 12);

  // Create test users
  const [driver1, driver2, driver3] = await Promise.all([
    prisma.user.create({ data: { email: 'driver1@delivery.com', password: hashedPassword, fullName: 'Alex Rivera', phone: '+1-555-0101' } }),
    prisma.user.create({ data: { email: 'driver2@delivery.com', password: hashedPassword, fullName: 'Sam Chen', phone: '+1-555-0102' } }),
    prisma.user.create({ data: { email: 'driver3@delivery.com', password: hashedPassword, fullName: 'Jordan Lee', phone: '+1-555-0103' } }),
  ]);

  console.log('Created users:', driver1.email, driver2.email, driver3.email);

  const now = new Date();
  const addMinutes = (d: Date, m: number): Date => new Date(d.getTime() + m * 60000);
  const addHours = (d: Date, h: number): Date => new Date(d.getTime() + h * 3600000);

  const jobsData = [
    // 6 Available jobs
    { status: 'AVAILABLE' as const, expiresAt: addMinutes(now, 10), scheduledStart: addHours(now, 1), scheduledEnd: addHours(now, 3), pickupAddress: '100 Main St, San Francisco, CA', pickupLat: 37.7749, pickupLng: -122.4194, payAmount: 4500, estimatedDurationMinutes: 90, stops: 3 },
    { status: 'AVAILABLE' as const, expiresAt: addMinutes(now, 25), scheduledStart: addHours(now, 2), scheduledEnd: addHours(now, 4), pickupAddress: '200 Market St, San Francisco, CA', pickupLat: 37.7935, pickupLng: -122.3958, payAmount: 3200, estimatedDurationMinutes: 75, stops: 2 },
    { status: 'AVAILABLE' as const, expiresAt: addMinutes(now, 45), scheduledStart: addHours(now, 3), scheduledEnd: addHours(now, 5), pickupAddress: '300 Mission St, San Francisco, CA', pickupLat: 37.7879, pickupLng: -122.4074, payAmount: 5800, estimatedDurationMinutes: 120, stops: 5 },
    { status: 'AVAILABLE' as const, expiresAt: addMinutes(now, 60), scheduledStart: addHours(now, 4), scheduledEnd: addHours(now, 6), pickupAddress: '400 Howard St, San Francisco, CA', pickupLat: 37.7843, pickupLng: -122.3991, payAmount: 2800, estimatedDurationMinutes: 60, stops: 2 },
    { status: 'AVAILABLE' as const, expiresAt: addMinutes(now, 5),  scheduledStart: addHours(now, 0.5), scheduledEnd: addHours(now, 2), pickupAddress: '500 Folsom St, San Francisco, CA', pickupLat: 37.7851, pickupLng: -122.3994, payAmount: 3600, estimatedDurationMinutes: 80, stops: 3 },
    { status: 'AVAILABLE' as const, expiresAt: addMinutes(now, 90), scheduledStart: addHours(now, 5), scheduledEnd: addHours(now, 7), pickupAddress: '600 Bryant St, San Francisco, CA', pickupLat: 37.7756, pickupLng: -122.4005, payAmount: 6200, estimatedDurationMinutes: 150, stops: 6 },
    // 2 Accepted
    { status: 'ACCEPTED' as const, assignedToId: driver1.id, acceptedAt: addMinutes(now, -5), expiresAt: addHours(now, 2), scheduledStart: addHours(now, 1), scheduledEnd: addHours(now, 3), pickupAddress: '700 Valencia St, San Francisco, CA', pickupLat: 37.7600, pickupLng: -122.4213, payAmount: 4200, estimatedDurationMinutes: 90, stops: 4 },
    { status: 'ACCEPTED' as const, assignedToId: driver2.id, acceptedAt: addMinutes(now, -10), expiresAt: addHours(now, 3), scheduledStart: addHours(now, 2), scheduledEnd: addHours(now, 4), pickupAddress: '800 24th St, San Francisco, CA', pickupLat: 37.7527, pickupLng: -122.4153, payAmount: 3800, estimatedDurationMinutes: 75, stops: 3 },
    // 1 In Progress
    { status: 'IN_PROGRESS' as const, assignedToId: driver3.id, acceptedAt: addMinutes(now, -30), startedAt: addMinutes(now, -15), expiresAt: addHours(now, 2), scheduledStart: addMinutes(now, -30), scheduledEnd: addHours(now, 2), pickupAddress: '900 Castro St, San Francisco, CA', pickupLat: 37.7609, pickupLng: -122.4350, payAmount: 5000, estimatedDurationMinutes: 110, stops: 4 },
    // 1 Completed
    { status: 'COMPLETED' as const, assignedToId: driver1.id, acceptedAt: addHours(now, -4), startedAt: addHours(now, -3.5), completedAt: addHours(now, -1), expiresAt: addHours(now, -3), scheduledStart: addHours(now, -4), scheduledEnd: addHours(now, -1), pickupAddress: '1000 Haight St, San Francisco, CA', pickupLat: 37.7694, pickupLng: -122.4469, payAmount: 4800, estimatedDurationMinutes: 90, stops: 3 },
  ];

  for (let i = 0; i < jobsData.length; i++) {
    const { stops: stopCount, ...jobFields } = jobsData[i];
    const totalPackages = stopCount * 2;

    const job = await prisma.job.create({
      data: {
        ...jobFields,
        totalStops: stopCount,
        totalPackages,
      },
    });

    for (let s = 1; s <= stopCount; s++) {
      // For completed jobs, make the last stop skipped to demonstrate structured skip reasons
      const isSkipped = job.status === 'COMPLETED' && s === stopCount;
      const stopStatus = isSkipped ? 'SKIPPED' as const : job.status === 'COMPLETED' ? 'COMPLETED' as const : 'PENDING' as const;

      const stop = await prisma.deliveryStop.create({
        data: {
          jobId: job.id,
          stopOrder: s,
          recipientName: `Recipient ${i + 1}-${s}`,
          address: `${1000 + s * 100} Test Ave, San Francisco, CA`,
          lat: 37.7749 + (s * 0.005),
          lng: -122.4194 + (s * 0.003),
          status: stopStatus,
          completedAt: stopStatus === 'COMPLETED' ? new Date() : null,
          skippedAt: isSkipped ? new Date() : null,
          skipReason: isSkipped ? 'CUSTOMER_UNAVAILABLE' : null,
          skipNote: isSkipped ? 'No answer after 3 attempts' : null,
        },
      });

      for (let p = 1; p <= 2; p++) {
        await prisma.package.create({
          data: {
            jobId: job.id,
            stopId: stop.id,
            barcode: `PKG-${i + 1}-${s}-${p}`,
            description: `Package ${p} for stop ${s}`,
            status: job.status === 'COMPLETED' ? 'DELIVERED' : 'PENDING',
            scannedAt: job.status === 'COMPLETED' ? new Date() : null,
          },
        });
      }
    }
  }

  console.log('Seeding complete!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
