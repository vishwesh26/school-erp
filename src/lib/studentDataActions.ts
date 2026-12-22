"use server";

import { createClient, getAuthUser } from "@/lib/supabase/server";
import { getCachedClassesWithCount, getCachedGrades } from "@/lib/cachedQueries";

export async function getStudentEditPayload(studentId: string) {
  const user = await getAuthUser();
  const role = user?.user_metadata?.role || "";
  if (!["admin", "teacher"].includes(role)) {
    return { success: false as const, error: "Unauthorized" };
  }

  const supabase = createClient();
  const [{ data: student, error }, grades, classes] = await Promise.all([
    supabase.from("Student").select("*").eq("id", studentId).single(),
    getCachedGrades(),
    getCachedClassesWithCount(),
  ]);

  if (error || !student) {
    return { success: false as const, error: error?.message || "Student not found" };
  }

  return {
    success: true as const,
    student,
    relatedData: { grades, classes },
  };
}

export async function getStudentTransferPayload() {
  const user = await getAuthUser();
  const role = user?.user_metadata?.role || "";
  if (!["admin", "teacher"].includes(role)) {
    return { success: false as const, error: "Unauthorized" };
  }

  const [grades, classes] = await Promise.all([
    getCachedGrades(),
    getCachedClassesWithCount(),
  ]);

  return {
    success: true as const,
    relatedData: { grades, classes },
  };
}
