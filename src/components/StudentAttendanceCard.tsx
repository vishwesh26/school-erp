import { createClient } from "@/lib/supabase/server";

const StudentAttendanceCard = async ({
  id,
  showLabel = true,
}: {
  id: string;
  showLabel?: boolean;
}) => {
  const supabase = createClient();
  const yearStart = new Date(new Date().getFullYear(), 0, 1).toISOString();

  const [{ count: totalDays, error: totalErr }, { count: presentDays, error: presentErr }] =
    await Promise.all([
      supabase
        .from("Attendance")
        .select("id", { count: "exact", head: true })
        .eq("studentId", id)
        .gte("date", yearStart),
      supabase
        .from("Attendance")
        .select("id", { count: "exact", head: true })
        .eq("studentId", id)
        .eq("present", true)
        .gte("date", yearStart),
    ]);

  if (totalErr) console.error(totalErr);
  if (presentErr) console.error(presentErr);

  const total = totalDays || 0;
  const present = presentDays || 0;
  const percentage = total === 0 ? 0 : (present / total) * 100;

  return (
    <div>
      <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
        {percentage ? percentage.toFixed(1) : "0"}%
      </h3>
      {showLabel && (
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mt-0.5">
          Avg Attendance
        </span>
      )}
    </div>
  );
};

export default StudentAttendanceCard;
