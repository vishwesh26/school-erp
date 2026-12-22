import { createClient, getAuthUser } from "@/lib/supabase/server";
import { getCachedClasses, getCachedSubjects, getCachedTeachers } from "@/lib/cachedQueries";
import BigCalendar from "./BigCalender";

const BigCalendarContainer = async ({
  type,
  id,
}: {
  type: "teacherId" | "classId";
  id: string | number;
}) => {
  if (!id) {
    return (
      <div className="flex items-center justify-center h-48 text-gray-400 text-sm">
        No schedule available.
      </div>
    );
  }

  const supabase = createClient();
  const [user, { data: dataRes }, lessonSubjects, lessonClasses, lessonTeachers] = await Promise.all([
    getAuthUser(),
    supabase
      .from('Lesson')
      .select('id, name, day, startTime, endTime, subjectId, classId, teacherId, subject:Subject(id, name), class:Class(id, name), teacher:Teacher(id, name, surname)')
      .eq(type, id),
    getCachedSubjects(),
    getCachedClasses(),
    getCachedTeachers(),
  ]);

  const role = user?.user_metadata?.role;
  const currentUserId = user?.id;

  const relatedData = {
    subjects: lessonSubjects,
    classes: lessonClasses,
    teachers: lessonTeachers,
  };

  const data = dataRes?.map((lesson: any) => ({
    id: lesson.id,
    title: lesson.name,
    start: lesson.startTime, // Pass ISO string
    end: lesson.endTime,     // Pass ISO string
    day: lesson.day,
    subject: lesson.subject,
    class: lesson.class,
    teacher: lesson.teacher,
    rawLesson: lesson,
  })) || [];

  return (
    <div className="">
      <BigCalendar
        data={data}
        role={role}
        currentUserId={currentUserId}
        relatedData={relatedData}
      />
    </div>
  );
};

export default BigCalendarContainer;
