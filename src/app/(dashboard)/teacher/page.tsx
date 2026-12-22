import Announcements from "@/components/Announcements";
import BigCalendarContainer from "@/components/BigCalendarContainer";
import FormContainer from "@/components/FormContainer";
import TeacherDashboardClient from "@/components/dashboard/TeacherDashboardClient";
import { getAssessments } from "@/lib/assessmentActions";
import { createClient, getAuthUser } from "@/lib/supabase/server";

const TeacherPage = async () => {
  const supabase = createClient();
  const user = await getAuthUser();
  const userId = user?.id;

  // Fetch teacher profile, supervised class, lesson count, homework, and assessments in parallel
  const [
    { data: teacher },
    { data: supervisedClass },
    lessonCountRes,
    assignmentsRes,
    assessmentData,
  ] = await Promise.all([
    userId
      ? supabase.from('Teacher').select('*').eq('id', userId).maybeSingle()
      : Promise.resolve({ data: null }),
    userId
      ? supabase.from('Class').select('id, name, capacity, gradeId, supervisorId').eq('supervisorId', userId).maybeSingle()
      : Promise.resolve({ data: null }),
    userId
      ? supabase.from('Lesson').select('id', { count: 'exact', head: true }).eq('teacherId', userId)
      : Promise.resolve({ count: 0 }),
    userId
      ? supabase
          .from('Assignment')
          .select('id, title, startDate, dueDate, createdAt, subject:Subject(name), class:Class(name)')
          .eq('teacherId', userId)
          .order('dueDate', { ascending: false })
          .limit(6)
      : Promise.resolve({ data: [] }),
    getAssessments({
      teacherId: userId,
      role: "teacher",
    }),
  ]);

  const lessonCount = lessonCountRes.count || 0;

  const homeworkItems: any[] = ((assignmentsRes as any).data || []).map((a: any) => ({
    id: a.id,
    title: a.title,
    subjectName: a.subject?.name || "General",
    className: a.class?.name,
    teacherName: teacher ? `${teacher.name} ${teacher.surname || ""}`.trim() : undefined,
    assignedDate: a.startDate || a.createdAt,
    dueDate: a.dueDate,
    status: new Date(a.dueDate) < new Date() ? "Pending" : "Assigned",
  }));

  // 5. Class Students Roster (Demo 5 style)
  let classStudents: any[] = [];
  if (supervisedClass?.id) {
    const { data: students } = await supabase
      .from('Student')
      .select('id, name, surname, img, rollNumber')
      .eq('classId', supervisedClass.id)
      .order('rollNumber', { ascending: true });

    classStudents = (students || []).map((s: any) => ({
      id: s.id,
      name: s.name,
      surname: s.surname,
      img: s.img,
      rollNumber: s.rollNumber,
      className: supervisedClass.name,
    }));
  }

  return (
    <TeacherDashboardClient
      teacher={teacher}
      supervisedClass={supervisedClass}
      lessonCount={lessonCount}
      homeworkItems={homeworkItems}
      classStudents={classStudents}
      assessmentData={assessmentData}
      createLessonModalSlot={
        <div className="flex items-center gap-2">
          <FormContainer table="lesson" type="create" data={{ teacherId: userId }} />
          <span className="text-xs font-bold text-slate-700 hidden sm:inline">Add Lesson</span>
        </div>
      }
      scheduleSlot={
        userId ? (
          <BigCalendarContainer type="teacherId" id={userId} />
        ) : (
          <div className="py-12 text-center text-slate-400 text-sm">No teacher schedule available.</div>
        )
      }
      announcementsSlot={<Announcements />}
    />
  );
};

export default TeacherPage;
