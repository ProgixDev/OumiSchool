import { Prisma } from "@prisma/client";
import { z } from "zod";

export const AvailabilitySlotSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
});

const SessionPricingOptionSchema = z.object({
  pricePerStudent: z.number().nonnegative(),
  accepted: z.boolean(),
});

const SessionPricingSchema = z.object({
  individual: z
    .object({
      online: SessionPricingOptionSchema.optional(),
      presential: SessionPricingOptionSchema.optional(),
    })
    .optional(),
  group: z
    .object({
      online: SessionPricingOptionSchema.optional(),
      presential: SessionPricingOptionSchema.optional(),
      maxStudents: z.number().int().positive().optional(),
    })
    .optional(),
  notes: z.string().optional(),
});

export const UpdateTutorProfileSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  bio: z.string().optional(),
  hourlyRate: z.number().positive().optional(),
  sessionPricing: SessionPricingSchema.optional(),
  subjects: z.array(z.string()).optional(),
  languages: z.array(z.string()).optional(),
  location: z.string().optional(),
  experience: z.string().optional(),
  qualifications: z.array(z.string()).optional(),
});

export const ListTutorsQuerySchema = z.object({
  subject: z.string().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  maxPrice: z.coerce.number().positive().optional(),
});

export const WeeklyAvailabilityQuerySchema = z.object({
  weekStart: z.string().datetime().optional(),
});

export const MonthlyAvailabilityQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
});

export type AvailabilitySlotInput = z.infer<typeof AvailabilitySlotSchema>;
export type UpdateTutorProfileInput = z.infer<typeof UpdateTutorProfileSchema>;
export type ListTutorsQuery = z.infer<typeof ListTutorsQuerySchema>;
export type WeeklyAvailabilityQuery = z.infer<
  typeof WeeklyAvailabilityQuerySchema
>;
export type MonthlyAvailabilityQuery = z.infer<
  typeof MonthlyAvailabilityQuerySchema
>;

export const BookedSlotsQuerySchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
});
export type BookedSlotsQuery = z.infer<typeof BookedSlotsQuerySchema>;

export type TutorPublicProfile = Prisma.TutorGetPayload<{
  include: {
    user: true;
    availability: true;
  };
}>;
