/**
 * Seed tutor availability slots for testing
 * Usage: npx ts-node scripts/seed-tutor-availability.ts
 */

import { prisma } from "../src/shared/db/prisma";

// Default availability: Mon-Fri, 9am-5pm
const DEFAULT_SLOTS = [
  { dayOfWeek: 1, startTime: "09:00", endTime: "12:00" }, // Monday morning
  { dayOfWeek: 1, startTime: "14:00", endTime: "17:00" }, // Monday afternoon
  { dayOfWeek: 2, startTime: "09:00", endTime: "12:00" }, // Tuesday morning
  { dayOfWeek: 2, startTime: "14:00", endTime: "17:00" }, // Tuesday afternoon
  { dayOfWeek: 3, startTime: "09:00", endTime: "12:00" }, // Wednesday morning
  { dayOfWeek: 3, startTime: "14:00", endTime: "17:00" }, // Wednesday afternoon
  { dayOfWeek: 4, startTime: "09:00", endTime: "12:00" }, // Thursday morning
  { dayOfWeek: 4, startTime: "14:00", endTime: "17:00" }, // Thursday afternoon
  { dayOfWeek: 5, startTime: "09:00", endTime: "12:00" }, // Friday morning
  { dayOfWeek: 5, startTime: "14:00", endTime: "17:00" }, // Friday afternoon
  { dayOfWeek: 6, startTime: "10:00", endTime: "13:00" }, // Saturday morning
  { dayOfWeek: 6, startTime: "14:00", endTime: "17:00" }, // Saturday afternoon
];

async function seedAvailability() {
  try {
    // Get all tutors
    const tutors = await prisma.tutor.findMany({
      include: { availability: true },
    });

    console.log(`Found ${tutors.length} tutors\n`);

    for (const tutor of tutors) {
      // Skip if already has availability
      if (tutor.availability.length > 0) {
        console.log(
          `⏭️  Tutor "${tutor.id}" already has ${tutor.availability.length} availability slots — skipping`,
        );
        continue;
      }

      // Add default availability
      const created = await prisma.availabilitySlot.createMany({
        data: DEFAULT_SLOTS.map((slot) => ({
          tutorId: tutor.id,
          ...slot,
        })),
      });

      console.log(
        `✅ Added ${created.count} availability slots to tutor "${tutor.id}"`,
      );
    }

    console.log("\n✨ Done!");
  } catch (error) {
    console.error("Error seeding availability:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

seedAvailability();
