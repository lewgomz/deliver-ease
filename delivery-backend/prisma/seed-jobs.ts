import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const addMinutes = (d: Date, m: number): Date => new Date(d.getTime() + m * 60000);
const addHours = (d: Date, h: number): Date => new Date(d.getTime() + h * 3600000);

const STOP_ADDRESSES = [
  { address: '2501 E Camelback Rd, Phoenix, AZ', lat: 33.5092, lng: -111.9750 },
  { address: '4700 N Central Ave, Phoenix, AZ', lat: 33.5050, lng: -112.0740 },
  { address: '1625 N Central Ave, Phoenix, AZ', lat: 33.4650, lng: -112.0740 },
  { address: '3300 N 7th St, Phoenix, AZ', lat: 33.4830, lng: -112.0630 },
  { address: '5000 E Van Buren St, Phoenix, AZ', lat: 33.4520, lng: -111.9610 },
  { address: '7014 E Camelback Rd, Scottsdale, AZ', lat: 33.5092, lng: -111.9280 },
  { address: '2000 E Rio Salado Pkwy, Tempe, AZ', lat: 33.4310, lng: -111.9080 },
  { address: '9460 W Northern Ave, Glendale, AZ', lat: 33.5530, lng: -112.2510 },
];

const RECIPIENT_NAMES = [
  'Maria Santos', 'David Kim', 'Lisa Johnson', 'James Wilson',
  'Emily Davis', 'Michael Brown', 'Sarah Miller', 'Robert Taylor',
];

async function main(): Promise<void> {
  const now = new Date();

  // Find existing users to optionally assign jobs
  const users = await prisma.user.findMany();
  const driver1 = users.find((u) => u.email === 'driver1@delivery.com');
  const driver2 = users.find((u) => u.email === 'driver2@delivery.com');

  // Clean existing job data
  console.log('Clearing existing jobs, stops, and packages...');
  await prisma.package.deleteMany();
  await prisma.deliveryStop.deleteMany();
  await prisma.job.deleteMany();

  const jobsData = [
    // --- AVAILABLE jobs (fresh, ready to accept) ---
    { status: 'AVAILABLE' as const, expiresAt: addMinutes(now, 15), scheduledStart: addHours(now, 1), scheduledEnd: addHours(now, 3), pickupAddress: '100 W Washington St, Phoenix, AZ', pickupLat: 33.4484, pickupLng: -112.0773, payAmount: 4500, estimatedDurationMinutes: 90, stops: 3 },
    { status: 'AVAILABLE' as const, expiresAt: addMinutes(now, 30), scheduledStart: addHours(now, 2), scheduledEnd: addHours(now, 4), pickupAddress: '2425 E Camelback Rd, Phoenix, AZ', pickupLat: 33.5092, pickupLng: -111.9780, payAmount: 3200, estimatedDurationMinutes: 75, stops: 2 },
    { status: 'AVAILABLE' as const, expiresAt: addMinutes(now, 45), scheduledStart: addHours(now, 3), scheduledEnd: addHours(now, 5), pickupAddress: '340 N 3rd St, Phoenix, AZ', pickupLat: 33.4530, pickupLng: -112.0700, payAmount: 5800, estimatedDurationMinutes: 120, stops: 5 },
    { status: 'AVAILABLE' as const, expiresAt: addMinutes(now, 60), scheduledStart: addHours(now, 4), scheduledEnd: addHours(now, 6), pickupAddress: '5150 N 16th St, Phoenix, AZ', pickupLat: 33.5110, pickupLng: -112.0480, payAmount: 2800, estimatedDurationMinutes: 60, stops: 2 },
    { status: 'AVAILABLE' as const, expiresAt: addMinutes(now, 5), scheduledStart: addHours(now, 0.5), scheduledEnd: addHours(now, 2), pickupAddress: '3939 E Indian School Rd, Phoenix, AZ', pickupLat: 33.4950, pickupLng: -111.9880, payAmount: 3600, estimatedDurationMinutes: 80, stops: 3 },
    { status: 'AVAILABLE' as const, expiresAt: addMinutes(now, 90), scheduledStart: addHours(now, 5), scheduledEnd: addHours(now, 7), pickupAddress: '7611 W Thomas Rd, Phoenix, AZ', pickupLat: 33.4810, pickupLng: -112.2200, payAmount: 6200, estimatedDurationMinutes: 150, stops: 6 },

    // --- ACCEPTED jobs (assigned to drivers, ready to start) ---
    ...(driver1 ? [
      { status: 'ACCEPTED' as const, assignedToId: driver1.id, acceptedAt: addMinutes(now, -5), expiresAt: addHours(now, 2), scheduledStart: addHours(now, 1), scheduledEnd: addHours(now, 3), pickupAddress: '1 N 1st St, Phoenix, AZ', pickupLat: 33.4495, pickupLng: -112.0760, payAmount: 4200, estimatedDurationMinutes: 90, stops: 4 },
    ] : []),
    ...(driver2 ? [
      { status: 'ACCEPTED' as const, assignedToId: driver2.id, acceptedAt: addMinutes(now, -10), expiresAt: addHours(now, 3), scheduledStart: addHours(now, 2), scheduledEnd: addHours(now, 4), pickupAddress: '4602 E Ray Rd, Phoenix, AZ', pickupLat: 33.3200, pickupLng: -111.9810, payAmount: 3800, estimatedDurationMinutes: 75, stops: 3 },
    ] : []),

    // --- COMPLETED job (for history) ---
    ...(driver1 ? [
      { status: 'COMPLETED' as const, assignedToId: driver1.id, acceptedAt: addHours(now, -4), startedAt: addHours(now, -3.5), completedAt: addHours(now, -1), expiresAt: addHours(now, -3), scheduledStart: addHours(now, -4), scheduledEnd: addHours(now, -1), pickupAddress: '2000 E Rio Salado Pkwy, Tempe, AZ', pickupLat: 33.4310, pickupLng: -111.9080, payAmount: 4800, estimatedDurationMinutes: 90, stops: 3 },
    ] : []),
  ];

  console.log(`Creating ${jobsData.length} jobs...`);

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
      const addrIdx = (i * 3 + s) % STOP_ADDRESSES.length;
      const nameIdx = (i * 2 + s) % RECIPIENT_NAMES.length;

      // For completed jobs, mark the last stop as skipped with a structured reason
      const isSkipped = job.status === 'COMPLETED' && s === stopCount;
      const stopStatus = isSkipped ? 'SKIPPED' as const : job.status === 'COMPLETED' ? 'COMPLETED' as const : 'PENDING' as const;

      const stop = await prisma.deliveryStop.create({
        data: {
          jobId: job.id,
          stopOrder: s,
          recipientName: RECIPIENT_NAMES[nameIdx],
          address: STOP_ADDRESSES[addrIdx].address,
          lat: STOP_ADDRESSES[addrIdx].lat,
          lng: STOP_ADDRESSES[addrIdx].lng,
          status: stopStatus,
          completedAt: stopStatus === 'COMPLETED' ? new Date() : null,
          skippedAt: isSkipped ? new Date() : null,
          skipReason: isSkipped ? 'ACCESS_ISSUE' : null,
          skipNote: isSkipped ? 'Gate code did not work' : null,
        },
      });

      for (let p = 1; p <= 2; p++) {
        await prisma.package.create({
          data: {
            jobId: job.id,
            stopId: stop.id,
            barcode: `PKG-${job.id.slice(0, 6)}-${s}-${p}`,
            description: `Package ${p} for ${RECIPIENT_NAMES[nameIdx]}`,
            status: job.status === 'COMPLETED' ? 'DELIVERED' : 'PENDING',
            scannedAt: job.status === 'COMPLETED' ? new Date() : null,
          },
        });
      }
    }

    const label = job.status === 'AVAILABLE' ? '🟢' : job.status === 'ACCEPTED' ? '🟡' : job.status === 'COMPLETED' ? '✅' : '⚪';
    console.log(`  ${label} ${job.status.padEnd(12)} $${(job.payAmount / 100).toFixed(2).padStart(6)} — ${jobFields.pickupAddress}`);
  }

  console.log('\nJobs seeded!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
