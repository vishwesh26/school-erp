import Announcements from "@/components/Announcements";
import BigCalendarContainer from "@/components/BigCalendarContainer";
import EventCalendar from "@/components/EventCalendar";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import StudentAttendanceCard from "@/components/StudentAttendanceCard";
import StudentDashboardClient from "@/components/dashboard/StudentDashboardClient";
import { getAssessments } from "@/lib/assessmentActions";
import { Suspense } from "react";

const StudentPage = async () => {
  const supabase = createClient();
  const user = await getAuthUser();
  const userId = user?.id;

  const { data: student } = userId
    ? await supabase
        .from('Student')
        .select('*, class:Class(*), grade:Grade!gradeId(level)')
        .eq('id', userId)
        .maybeSingle()
    : { data: null };

  const classId = student?.classId;

  // Fetch lesson count, homework, classmates, and assessments in parallel
  const [lessonCountRes, assignmentsRes, classmatesRes, assessmentData] = await Promise.all([
    classId
      ? supabase.from("Lesson").select("id", { count: "exact", head: true }).eq("classId", classId)
      : Promise.resolve({ count: 0 }),
    classId
      ? supabase
          .from("Assignment")
          .select("id, title, startDate, dueDate, createdAt, subject:Subject(name), teacher:Teacher(id, name, surname)")
          .eq("classId", classId)
          .order("dueDate", { ascending: false })
          .limit(6)
      : Promise.resolve({ data: [] }),
    classId
      ? supabase
          .from("Student")
          .select("id, name, surname, img, rollNumber")
          .eq("classId", classId)
          .order("rollNumber", { ascending: true })
      : Promise.resolve({ data: [] }),
    getAssessments({
      classId,
      className: student?.class?.name,
      studentId: userId,
      role: "student",
    }),
  ]);

  const lessonCount = lessonCountRes.count || 0;

  const homeworkItems: any[] = ((assignmentsRes as any).data || []).map((a: any) => ({
    id: a.id,
    title: a.title,
    subjectName: a.subject?.name || "General",
    className: student?.class?.name,
    teacherName: a.teacher ? `${a.teacher.name} ${a.teacher.surname || ""}`.trim() : undefined,
    assignedDate: a.startDate || a.createdAt,
    dueDate: a.dueDate,
    status: new Date(a.dueDate) < new Date() ? "Pending" : "Assigned",
  }));

  const classmates: any[] = ((classmatesRes as any).data || []).map((s: any) => ({
    id: s.id,
    name: s.name,
    surname: s.surname,
    img: s.img,
    rollNumber: s.rollNumber,
    className: student?.class?.name,
  }));

  return (
    <StudentDashboardClient
      student={student}
      lessonCount={lessonCount}
      homeworkItems={homeworkItems}
      classmates={classmates}
      assessmentData={assessmentData}
      attendanceSlot={
        <Suspense fallback={<div className="h-6 w-16 bg-slate-100 animate-pulse rounded" />}>
          <StudentAttendanceCard id={userId!} showLabel={false} />
        </Suspense>
      }
      scheduleSlot={
        classId ? (
          <BigCalendarContainer type="classId" id={classId} />
        ) : (
          <div className="py-12 text-center text-slate-400 text-sm">No class schedule assigned.</div>
        )
      }
      calendarSlot={<EventCalendar />}
      announcementsSlot={<Announcements classId={classId} />}
    />
  );
};

export default StudentPage;
