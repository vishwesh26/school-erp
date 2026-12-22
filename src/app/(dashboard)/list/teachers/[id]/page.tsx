import Announcements from "@/components/Announcements";
import BigCalendarContainer from "@/components/BigCalendarContainer";
import FormContainer from "@/components/FormContainer";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { formatClassName, formatDate } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

const SingleTeacherPage = async ({
  params: { id },
}: {
  params: { id: string };
}) => {
  const supabase = createClient();
  const [
    user,
    { data: teacher, error },
    { data: teacherSubjectsRes },
    { data: teacherClassesRes },
    { count: lessonsCount },
  ] = await Promise.all([
    getAuthUser(),
    supabase.from("Teacher").select("*").eq("id", id).single(),
    supabase
      .from("_SubjectToTeacher")
      .select("A, subject:Subject(id, name)")
      .eq("B", id),
    supabase.from("Class").select("id, name, gradeId").eq("supervisorId", id),
    supabase
      .from("Lesson")
      .select("id", { count: "exact", head: true })
      .eq("teacherId", id),
  ]);

  const role = user?.user_metadata?.role || "";

  if (error || !teacher) {
    return notFound();
  }

  const teacherClasses = (teacherClassesRes || []).sort((a: any, b: any) =>
    (a.name || "").localeCompare(b.name || "", undefined, { numeric: true })
  );
  const teacherSubjects = (teacherSubjectsRes || [])
    .map((item: any) => item.subject)
    .filter(Boolean)
    .sort((a: any, b: any) => (a.name || "").localeCompare(b.name || ""));
  const teacherSubjectIds = (teacherSubjectsRes || []).map((item: any) => item.A);
  const teacherClassIds = teacherClasses.map((c: any) => c.id);

  const teacherWithSubjects = {
    ...teacher,
    subjects: teacherSubjectIds,
    classes: teacherClassIds,
  };

  const fullName = `${teacher.name || ""} ${teacher.surname || ""}`.trim();
  const initials = `${(teacher.name || "").charAt(0)}${(teacher.surname || "").charAt(0)}`.toUpperCase() || "T";

  return (
    <div className="flex-1 p-3 sm:p-5 flex flex-col gap-4 max-w-[1600px] mx-auto w-full">
      {/* BREADCRUMB */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/list/teachers"
          prefetch={false}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4e282c] bg-white border border-slate-200 hover:bg-[#f4eaea] px-3.5 py-2 rounded-xl shadow-2xs transition-colors"
        >
          ← Back to Teachers Directory
        </Link>
        {teacher.username && (
          <span className="px-3 py-1 rounded-xl bg-white border border-slate-200 text-xs font-mono font-bold text-slate-600 shadow-2xs">
            ID: {teacher.username}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-4 xl:flex-row">
        {/* LEFT */}
        <div className="w-full xl:w-2/3 flex flex-col gap-4">
          {/* TOP */}
          <div className="flex flex-col lg:flex-row gap-4">
            {/* USER INFO CARD */}
            <div className="bg-gradient-to-br from-[#2d1215] via-[#4e282c] to-[#1f0c0e] text-white p-6 rounded-3xl flex-1 flex flex-col sm:flex-row gap-6 shadow-md border border-white/10 relative overflow-hidden">
              <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-[#f16122]/25 rounded-full blur-2xl pointer-events-none" />

              <div className="flex-shrink-0 flex items-center justify-center z-10">
                <div className="p-1 rounded-2xl bg-gradient-to-br from-white/30 to-white/5 border border-white/20 shadow-lg">
                  {teacher.img ? (
                    <Image
                      src={teacher.img}
                      alt={fullName}
                      width={128}
                      height={128}
                      className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover shadow-inner"
                    />
                  ) : (
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-gradient-to-tr from-[#f16122] to-[#fb923c] text-white font-black text-3xl flex items-center justify-center shadow-inner">
                      {initials}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-1 flex flex-col justify-between gap-4 min-w-0 z-10">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white leading-snug truncate">
                      {fullName}
                    </h1>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="text-[10px] font-black text-[#FAE27C] uppercase tracking-widest bg-white/10 px-2.5 py-0.5 rounded-full border border-white/15">
                        Faculty Profile
                      </span>
                      {teacher.sex && (
                        <span className="text-[10px] font-bold text-white/75 uppercase">
                          {teacher.sex}
                        </span>
                      )}
                    </div>
                  </div>
                  {role === "admin" && (
                    <FormContainer
                      table="teacher"
                      type="update"
                      data={teacherWithSubjects}
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-semibold">
                  <div className="flex items-center gap-2.5 bg-white/10 backdrop-blur-md px-3 py-2 rounded-xl border border-white/10 min-w-0">
                    <Image src="/blood.png" alt="" width={14} height={14} className="invert brightness-200 flex-shrink-0" />
                    <span className="truncate text-white/90">{teacher.bloodType || "—"}</span>
                  </div>

                  <div className="flex items-center gap-2.5 bg-white/10 backdrop-blur-md px-3 py-2 rounded-xl border border-white/10 min-w-0">
                    <Image src="/date.png" alt="" width={14} height={14} className="invert brightness-200 flex-shrink-0" />
                    <span className="truncate text-white/90">
                      {formatDate(teacher.birthday) || "—"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 bg-white/10 backdrop-blur-md px-3 py-2 rounded-xl border border-white/10 min-w-0 sm:col-span-2" title={teacher.email || ""}>
                    <Image src="/mail.png" alt="" width={14} height={14} className="invert brightness-200 flex-shrink-0" />
                    <span className="truncate text-white/90">{teacher.email || "—"}</span>
                  </div>

                  <div className="flex items-center gap-2.5 bg-white/10 backdrop-blur-md px-3 py-2 rounded-xl border border-white/10 min-w-0 sm:col-span-2">
                    <Image src="/phone.png" alt="" width={14} height={14} className="invert brightness-200 flex-shrink-0" />
                    <span className="truncate text-white/90">{teacher.phone || "—"}</span>
                  </div>

                  {teacher.address && (
                    <div className="flex items-center gap-2.5 bg-white/10 backdrop-blur-md px-3 py-2 rounded-xl border border-white/10 min-w-0 sm:col-span-2" title={teacher.address}>
                      <span className="text-xs flex-shrink-0">📍</span>
                      <span className="truncate text-white/90">{teacher.address}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* STAT CARDS */}
            <div className="grid grid-cols-3 lg:grid-cols-1 gap-3 lg:w-44 shrink-0">
              <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                  <Image src="/singleBranch.png" alt="" width={20} height={20} className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-900 leading-none">
                    {teacherSubjects.length}
                  </h2>
                  <span className="text-[11px] font-bold text-slate-400">Subjects</span>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 flex items-center justify-center shrink-0">
                  <Image src="/singleLesson.png" alt="" width={20} height={20} className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-900 leading-none">
                    {lessonsCount || 0}
                  </h2>
                  <span className="text-[11px] font-bold text-slate-400">Lessons</span>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                  <Image src="/singleClass.png" alt="" width={20} height={20} className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-900 leading-none">
                    {teacherClasses.length}
                  </h2>
                  <span className="text-[11px] font-bold text-slate-400">Classes</span>
                </div>
              </div>
            </div>
          </div>

          {/* SCHEDULE */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-xs p-4 sm:p-6 overflow-x-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#f16122]" />
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Teacher&apos;s Weekly Schedule
                </h2>
              </div>
              <span className="text-xs font-semibold text-slate-400">
                {lessonsCount || 0} scheduled lessons
              </span>
            </div>
            <div className="min-h-[600px]">
              <BigCalendarContainer type="teacherId" id={teacher.id} />
            </div>
          </div>
        </div>

        {/* RIGHT */}
        <div className="w-full xl:w-1/3 flex flex-col gap-4">
          {/* ASSIGNED SUBJECTS */}
          <div className="bg-white p-5 rounded-3xl shadow-xs border border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-indigo-600" />
                Assigned Subjects
              </h2>
              <span className="text-[11px] text-slate-500 font-bold bg-slate-100 px-2 py-0.5 rounded-full">
                {teacherSubjects.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {teacherSubjects.map((subject: any) => (
                <span
                  key={subject.id}
                  className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold border border-indigo-100"
                >
                  📚 {subject.name}
                </span>
              ))}
              {teacherSubjects.length === 0 && (
                <span className="text-xs text-slate-400 italic">
                  No subjects assigned yet.
                </span>
              )}
            </div>
          </div>

          {/* SUPERVISED CLASSES */}
          <div className="bg-white p-5 rounded-3xl shadow-xs border border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#f16122]" />
                Supervised Classes
              </h2>
              <span className="text-[11px] text-slate-500 font-bold bg-slate-100 px-2 py-0.5 rounded-full">
                {teacherClasses.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {teacherClasses.map((cls: any) => (
                <Link
                  key={cls.id}
                  href={`/list/classes?gradeId=${cls.gradeId}&classId=${cls.id}`}
                  prefetch={false}
                  className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-bold border border-amber-200/80 transition-all"
                >
                  🏫 {formatClassName(cls.name)}
                </Link>
              ))}
              {teacherClasses.length === 0 && (
                <span className="text-xs text-slate-400 italic">
                  No classes assigned yet.
                </span>
              )}
            </div>
          </div>

          {/* QUICK SHORTCUTS */}
          <div className="bg-white p-5 rounded-3xl shadow-xs border border-slate-100">
            <h2 className="text-xs font-black text-slate-800 uppercase tracking-wider mb-3">
              Quick Shortcuts
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs font-bold">
              <Link
                prefetch={false}
                className="p-3 rounded-xl bg-sky-50 text-sky-800 hover:bg-sky-100 border border-sky-100 transition-colors"
                href={`/list/lessons?teacherId=${teacher.id}`}
              >
                📅 Lessons
              </Link>
              <Link
                prefetch={false}
                className="p-3 rounded-xl bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-100 transition-colors"
                href={`/list/assignments?teacherId=${teacher.id}`}
              >
                📝 Assignments
              </Link>
              <Link
                prefetch={false}
                className="p-3 rounded-xl bg-rose-50 text-rose-800 hover:bg-rose-100 border border-rose-100 transition-colors"
                href={`/list/exams?teacherId=${teacher.id}`}
              >
                🧾 Exams
              </Link>
              {teacherClasses[0] ? (
                <Link
                  prefetch={false}
                  className="p-3 rounded-xl bg-purple-50 text-purple-800 hover:bg-purple-100 border border-purple-100 transition-colors"
                  href={`/list/students?gradeId=${teacherClasses[0].gradeId}&classId=${teacherClasses[0].id}`}
                >
                  🎓 Class Students
                </Link>
              ) : (
                <Link
                  prefetch={false}
                  className="p-3 rounded-xl bg-purple-50 text-purple-800 hover:bg-purple-100 border border-purple-100 transition-colors"
                  href="/list/students"
                >
                  🎓 Students
                </Link>
              )}
            </div>
          </div>

          <Announcements />
        </div>
      </div>
    </div>
  );
};

export default SingleTeacherPage;
