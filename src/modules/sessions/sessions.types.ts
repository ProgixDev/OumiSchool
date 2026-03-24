import { Prisma } from "@prisma/client";
import { z } from "zod";

export const RequestSessionSchema = z.object({
  tutorId: z.string().uuid(),
  childId: z.string().uuid(),
  // For group sessions: additional children beyond the primary childId
  childrenIds: z.array(z.string().uuid()).optional(),
  startTime: z.string().datetime({ offset: true }),
  endTime: z.string().datetime({ offset: true }),
  timezone: z.string().min(2).max(64).optional(),
  subjectId: z.string().uuid().optional(),
  seriesId: z.string().uuid().optional(),
  lessonId: z.string().uuid().optional(),
  mode: z.enum(["online", "presential"]).default("online"),
  type: z.enum(["individual", "group"]).default("individual"),
  recurring: z.boolean().default(false),
});

export type RequestSessionInput = z.infer<typeof RequestSessionSchema>;

export const AddMeetingLinkSchema = z.object({
  meetingLink: z.string().url(),
});
export type AddMeetingLinkInput = z.infer<typeof AddMeetingLinkSchema>;

export type SessionWithRelations = Prisma.SessionGetPayload<{
  include: {
    tutor: {
      include: {
        user: true;
      };
    };
    parent: {
      include: {
        user: true;
      };
    };
    child: true;
    revenue: true;
    sessionChildren: {
      include: { child: true };
    };
  };
}>;
