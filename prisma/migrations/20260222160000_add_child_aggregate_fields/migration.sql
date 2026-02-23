-- AlterTable: add denormalized performance aggregates to Child
ALTER TABLE "Child"
  ADD COLUMN "avgScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "attendanceRate" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "enrolledSubjects" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Backfill aggregates for existing children from historical PerformanceRecord rows
WITH perf AS (
  SELECT
    pr."childId",
    ROUND(COALESCE(AVG(pr.score), 0)::numeric, 1)::double precision AS avg_score,
    CASE
      WHEN COUNT(*) = 0 THEN 0
      ELSE ROUND((SUM(CASE WHEN pr.attended THEN 1 ELSE 0 END)::numeric / COUNT(*)::numeric) * 100)::int
    END AS attendance_rate,
    COALESCE(ARRAY_AGG(DISTINCT pr."subjectId"), ARRAY[]::text[]) AS enrolled_subjects
  FROM "PerformanceRecord" pr
  GROUP BY pr."childId"
)
UPDATE "Child" c
SET
  "avgScore" = perf.avg_score,
  "attendanceRate" = perf.attendance_rate,
  "enrolledSubjects" = perf.enrolled_subjects
FROM perf
WHERE c.id = perf."childId";
