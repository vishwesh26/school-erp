import { getAuthUser } from "@/lib/supabase/server";
import {
  getCachedAssignmentTitles,
  getCachedClasses,
  getCachedClassesWithCount,
  getCachedExamTitles,
  getCachedGrades,
  getCachedLessonNames,
  getCachedStudentNames,
  getCachedSubjects,
  getCachedTeachers,
} from "@/lib/cachedQueries";
import FormModal from "./FormModal";

export type FormContainerProps = {
  table:
  | "teacher"
  | "student"
  | "parent"
  | "subject"
  | "class"
  | "lesson"
  | "exam"
  | "assignment"
  | "result"
  | "attendance"
  | "event"
  | "announcement"
  | "librarian"
  | "book"
  | "feeCategory"
  | "inquiry";
  type: "create" | "update" | "delete" | "transfer";
  data?: any;
  id?: number | string;
};

const FormContainer = async ({ table, type, data, id }: FormContainerProps) => {
  let relatedData = {};

  const user = await getAuthUser();
  const role = user?.user_metadata?.role;
  const currentUserId = user?.id;

  // Restrict parents from accessing any form or profile modification
  if (role === "parent") {
    return null;
  }

  // Protect class deletion: Admin only
  if (table === "class" && type === "delete" && role !== "admin") {
    return null;
  }

  if (type !== "delete") {
    switch (table) {
      case "subject": {
        const subjectTeachers = await getCachedTeachers();
        relatedData = { teachers: subjectTeachers };
        break;
      }
      case "class": {
        const [classGrades, classTeachers] = await Promise.all([
          getCachedGrades(),
          getCachedTeachers(),
        ]);
        relatedData = { teachers: classTeachers, grades: classGrades };
        break;
      }
      case "teacher": {
        const [teacherSubjects, teacherClasses] = await Promise.all([
          getCachedSubjects(),
          getCachedClasses(),
        ]);
        relatedData = { subjects: teacherSubjects, classes: teacherClasses };
        break;
      }
      case "student": {
        const [studentGrades, studentClasses] = await Promise.all([
          getCachedGrades(),
          getCachedClassesWithCount(),
        ]);
        relatedData = { classes: studentClasses, grades: studentGrades };
        break;
      }
      case "exam": {
        const examLessons = await getCachedLessonNames();
        const examLessonsFiltered = role === "teacher"
          ? examLessons.filter((l: any) => l.teacherId === currentUserId)
          : examLessons;
        relatedData = { lessons: examLessonsFiltered };
        break;
      }
      case "assignment": {
        const [assignmentSubjects, assignmentClasses] = await Promise.all([
          getCachedSubjects(),
          getCachedClasses(),
        ]);
        relatedData = { subjects: assignmentSubjects, classes: assignmentClasses };
        break;
      }
      case "lesson": {
        const [lessonSubjects, lessonClasses, lessonTeachers] = await Promise.all([
          getCachedSubjects(),
          getCachedClasses(),
          getCachedTeachers(),
        ]);
        relatedData = {
          subjects: lessonSubjects,
          classes: lessonClasses,
          teachers: lessonTeachers,
        };
        if (role === "teacher" && type === "create" && currentUserId && !data?.teacherId) {
          data = { ...data, teacherId: currentUserId };
        }
        break;
      }
      case "result": {
        const [resultExams, resultAssignments, resultStudents] = await Promise.all([
          getCachedExamTitles(),
          getCachedAssignmentTitles(),
          getCachedStudentNames(),
        ]);
        relatedData = {
          exams: resultExams,
          assignments: resultAssignments,
          students: resultStudents,
        };
        break;
      }
      case "event":
      case "announcement": {
        const eventGrades = await getCachedGrades();
        relatedData = { grades: eventGrades };
        break;
      }
      default:
        break;
    }
  }

  return (
    <div className="">
      <FormModal
        table={table}
        type={type}
        data={data}
        id={id}
        relatedData={relatedData}
      />
    </div>
  );
};

export default FormContainer;
