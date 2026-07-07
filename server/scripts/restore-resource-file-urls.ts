/**
 * Restore Resource.fileUrl values from a backup file produced by
 * scripts/repoint-resources-to-placeholder.ts.
 *
 * Usage:
 *   npx ts-node scripts/restore-resource-file-urls.ts <backup-file>
 *   npx ts-node scripts/restore-resource-file-urls.ts <backup-file> --dry-run
 */

import fs from "fs";
import { prisma } from "../src/shared/db/prisma";

interface BackupEntry {
  id: string;
  title: string;
  fileUrl: string;
}

interface BackupFile {
  timestamp: string;
  placeholderPath: string;
  count: number;
  entries: BackupEntry[];
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const backupPath = args.find((a) => !a.startsWith("--"));

  if (!backupPath) {
    console.error(
      "Usage: ts-node scripts/restore-resource-file-urls.ts <backup-file>",
    );
    process.exit(1);
  }

  if (!fs.existsSync(backupPath)) {
    console.error("Backup file not found:", backupPath);
    process.exit(1);
  }

  const backup = JSON.parse(
    fs.readFileSync(backupPath, "utf-8"),
  ) as BackupFile;

  console.log(`Loaded backup from ${backup.timestamp}`);
  console.log(`Contains ${backup.entries.length} entries.`);

  if (dryRun) {
    console.log("--dry-run: would restore", backup.entries.length, "rows.");
    console.log("First 5:");
    backup.entries.slice(0, 5).forEach((e) => {
      console.log(`  ${e.id}  "${e.title}"  -> ${e.fileUrl}`);
    });
    return;
  }

  let restored = 0;
  let missing = 0;
  for (const entry of backup.entries) {
    const result = await prisma.resource.updateMany({
      where: { id: entry.id },
      data: { fileUrl: entry.fileUrl },
    });
    if (result.count === 0) missing++;
    else restored++;
  }

  console.log(`Restored ${restored} resources.`);
  if (missing > 0) console.log(`${missing} rows not found (deleted?).`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
