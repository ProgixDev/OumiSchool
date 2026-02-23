import { Prisma } from "@prisma/client";

export type RevenueRecord = Prisma.RevenueGetPayload<{
  include: {
    session: true;
    tutor: {
      include: {
        user: true;
      };
    };
  };
}>;

export interface RevenueEntry {
  gross: number;
  commission: number;
  net: number;
}
