/**
 * Seed custom availability schedules for different tutors
 * Run: npx ts-node scripts/seed-tutor-availability-custom.ts
 */

import { prisma } from "../src/shared/db/prisma";

// Customize per tutor
const TUTOR_SCHEDULES: Record<
  string,
  Array<{ dayOfWeek: number; startTime: string; endTime: string }>
> = {
  // Tutor 1: Morning & Afternoon (Mon-Fri)
  "2be8c076-6cf4-40c7-9302-502cca0b3fde": [
    { dayOfWeek: 1, startTime: "08:00", endTime: "11:00" }, // Monday morning
    { dayOfWeek: 1, startTime: "13:00", endTime: "16:00" }, // Monday afternoon
    { dayOfWeek: 2, startTime: "08:00", endTime: "11:00" },
    { dayOfWeek: 2, startTime: "13:00", endTime: "16:00" },
    { dayOfWeek: 3, startTime: "08:00", endTime: "11:00" },
    { dayOfWeek: 3, startTime: "13:00", endTime: "16:00" },
    { dayOfWeek: 4, startTime: "08:00", endTime: "11:00" },
    { dayOfWeek: 4, startTime: "13:00", endTime: "16:00" },
    { dayOfWeek: 5, startTime: "08:00", endTime: "11:00" },
    { dayOfWeek: 5, startTime: "13:00", endTime: "16:00" },
  ],

  // Tutor 2: Evening & Weekends
  "8781ae86-2a87-4d25-b29a-6c3864bbfe1c": [
    { dayOfWeek: 1, startTime: "17:00", endTime: "20:00" }, // Monday evening
    { dayOfWeek: 2, startTime: "17:00", endTime: "20:00" },
    { dayOfWeek: 3, startTime: "17:00", endTime: "20:00" },
    { dayOfWeek: 4, startTime: "17:00", endTime: "20:00" },
    { dayOfWeek: 5, startTime: "17:00", endTime: "20:00" },
    { dayOfWeek: 5, startTime: "20:00", endTime: "22:00" }, // Friday night
    { dayOfWeek: 6, startTime: "10:00", endTime: "18:00" }, // Saturday all day
    { dayOfWeek: 0, startTime: "14:00", endTime: "20:00" }, // Sunday afternoon
  ],
};

async function seedCustomAvailability() {
  try {
    const tutors = await prisma.tutor.findMany();
    console.log(`Found ${tutors.length} tutors\n`);

    for (const tutor of tutors) {
      // Delete existing slots
      await prisma.availabilitySlot.deleteMany({
        where: { tutorId: tutor.id },
      });

      const schedule = TUTOR_SCHEDULES[tutor.id];
      if (!schedule) {
        console.log(`⏭️  No schedule defined for tutor "${tutor.id}"`);
        continue;
      }

      // Add new schedule
      const created = await prisma.availabilitySlot.createMany({
        data: schedule.map((slot) => ({
          tutorId: tutor.id,
          ...slot,
        })),
      });

      console.log(`✅ Seeded ${created.count} slots for tutor "${tutor.id}"`);
    }

    console.log("\n✨ Done!");
  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

seedCustomAvailability();
