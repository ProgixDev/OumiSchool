/**
 * Soft-delete every Resource row tagged as a mini-game (isGame = true).
 *
 * WHY: Seed data created demo games whose fileUrl values were repointed to a
 * placeholder PDF. Admin needs to start fresh and re-upload real HTML game
 * files via the dashboard.
 *
 * SAFETY:
 *   - Sets deletedAt timestamp instead of hard delete (recoverable via DB).
 *   - Prints summary before running, supports --dry-run.
 *
 * Usage:
 *   npx ts-node scripts/delete-games.ts --dry-run
 *   npx ts-node scripts/delete-games.ts
 */

import { prisma } from "../src/shared/db/prisma";

async function main() {
  const dryRun = process.argv.includes("--dry-run");

  const games = await prisma.resource.findMany({
    where: { isGame: true, deletedAt: null },
    select: { id: true, title: true, fileUrl: true, uploaderId: true },
  });

  console.log(`Found ${games.length} game resources tagged isGame=true:\n`);
  for (const g of games) {
    console.log(`  • ${g.id}  ${g.title}  →  ${g.fileUrl}`);
  }
  console.log();

  if (games.length === 0) {
    console.log("Nothing to delete.");
    return;
  }

  if (dryRun) {
    console.log("[dry-run] No changes applied.");
    return;
  }

  const ids = games.map((g) => g.id);
  const result = await prisma.resource.updateMany({
    where: { id: { in: ids } },
    data: { deletedAt: new Date() },
  });

  console.log(`✅ Soft-deleted ${result.count} game resources.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
