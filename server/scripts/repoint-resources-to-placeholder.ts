/**
 * Re-point every Resource.fileUrl to the placeholder PDF in Supabase Storage.
 *
 * WHY: Old DB rows reference fileUrl paths that no longer exist in the
 * `oumischool-resources` bucket after the storage migration. Until tutors
 * re-upload their files, point them at a generic placeholder so opens don't
 * 404.
 *
 * SAFETY: Original fileUrl values are saved to a timestamped JSON backup at
 * scripts/backups/resource-fileurls-{timestamp}.json BEFORE the update runs.
 * To revert, run scripts/restore-resource-file-urls.ts <backup-file>.
 *
 * Usage:
 *   npx ts-node scripts/repoint-resources-to-placeholder.ts
 *   npx ts-node scripts/repoint-resources-to-placeholder.ts --dry-run
 */

import fs from "fs";
import path from "path";
import { prisma } from "../src/shared/db/prisma";

const PLACEHOLDER_PATH = "resources/placeholder.pdf";
const BACKUP_DIR = path.join(__dirname, "backups");

async function main() {
  const dryRun = process.argv.includes("--dry-run");

  const resources = await prisma.resource.findMany({
    where: { deletedAt: null },
    select: { id: true, title: true, fileUrl: true },
  });

  console.log(`Found ${resources.length} active resources.`);

  const toUpdate = resources.filter((r) => r.fileUrl !== PLACEHOLDER_PATH);
  console.log(`${toUpdate.length} need re-pointing.`);
  console.log(
    `${resources.length - toUpdate.length} already point to placeholder (skipped).`,
  );

  if (toUpdate.length === 0) {
    console.log("Nothing to do.");
    return;
  }

  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupFile = path.join(
    BACKUP_DIR,
    `resource-fileurls-${timestamp}.json`,
  );

  if (dryRun) {
    console.log("--dry-run: would write backup to", backupFile);
    console.log("--dry-run: would update", toUpdate.length, "rows.");
    console.log("First 5 affected:");
    toUpdate.slice(0, 5).forEach((r) => {
      console.log(`  ${r.id}  "${r.title}"  ${r.fileUrl}`);
    });
    return;
  }

  fs.writeFileSync(
    backupFile,
    JSON.stringify(
      {
        timestamp,
        placeholderPath: PLACEHOLDER_PATH,
        count: toUpdate.length,
        entries: toUpdate,
      },
      null,
      2,
    ),
  );
  console.log("Backup written:", backupFile);

  const ids = toUpdate.map((r) => r.id);
  const result = await prisma.resource.updateMany({
    where: { id: { in: ids } },
    data: { fileUrl: PLACEHOLDER_PATH },
  });

  console.log(`Updated ${result.count} resources to ${PLACEHOLDER_PATH}.`);
  console.log("To revert, run:");
  console.log(
    `  npx ts-node scripts/restore-resource-file-urls.ts "${backupFile}"`,
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
