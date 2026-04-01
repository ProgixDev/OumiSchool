export function colorForSubject(subject: string): string {
  const key = subject.toLowerCase();
  if (key.includes("math")) return "#3B82F6";
  if (key.includes("fr")) return "#EF4444";
  if (key.includes("science")) return "#8B5CF6";
  if (key.includes("english")) return "#06B6D4";
  if (key.includes("history")) return "#F59E0B";
  return "#10B981";
}
