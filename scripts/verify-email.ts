/// <reference types="node" />
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.argv[2];

  if (!email) {
    console.error("Usage: npx tsx scripts/verify-email.ts <email>");
    process.exit(1);
  }

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    console.error(`No user found with email: ${email}`);
    process.exit(1);
    return;
  }

  if (user.emailVerified) {
    console.log(`Email ${email} is already verified.`);
    process.exit(0);
  }

  await prisma.user.update({
    where: { email },
    data: { emailVerified: true },
  });

  console.log(`Email ${email} has been verified successfully.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
