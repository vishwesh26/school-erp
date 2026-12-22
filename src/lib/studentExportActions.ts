"use server";

import { createClient, getAuthUser } from "@/lib/supabase/server";

export interface ExportStudentItem {
  id: string;
  name: string;
  surname?: string;
  rollNumber?: string;
  email?: string;
  phone?: string;
  bloodType?: string;
  parentName?: string;
}

export async function exportStudentsForPdf(params: {
  classId?: string;
  search?: string;
  isAlumniView?: boolean;
  academicYearId?: string;
}): Promise<{ success: boolean; students: ExportStudentItem[]; error?: string }> {
  try {
    const user = await getAuthUser();
    const role = user?.user_metadata?.role || "";
    if (!["admin", "teacher", "accountant"].includes(role)) {
      return { success: false, students: [], error: "Unauthorized" };
    }

    const supabase = createClient();
    const { classId, search, isAlumniView, academicYearId } = params;

    if (isAlumniView && academicYearId) {
      const { data: exportRaw, error } = await supabase
        .from("StudentHistory")
        .select(
          "Student(id, name, surname, rollNumber, email, phone, bloodType, parent:Parent(name, surname))"
        )
        .eq("status", "Passed Out")
        .eq("academicYearId", academicYearId);

      if (error) {
        return { success: false, students: [], error: error.message };
      }

      const students = (exportRaw || [])
        .map((h: any) => h.Student)
        .filter(Boolean)
        .map((s: any) => ({
          id: s.id,
          name: s.name,
          surname: s.surname,
          rollNumber: s.rollNumber,
          email: s.email,
          phone: s.phone,
          bloodType: s.bloodType,
          parentName: s.parent
            ? `${s.parent.name || ""} ${s.parent.surname || ""}`.trim()
            : "N/A",
        }))
        .sort((a: ExportStudentItem, b: ExportStudentItem) =>
          (a.name || "").localeCompare(b.name || "")
        );

      return { success: true, students };
    }

    const BATCH_SIZE = 1000;
    const exportRaw: any[] = [];
    let fromExp = 0;
    let hasMoreExp = true;

    while (hasMoreExp) {
      let q = supabase
        .from("Student")
        .select(
          "id, name, surname, rollNumber, email, phone, bloodType, parent:Parent(name, surname)"
        )
        .order("name", { ascending: true })
        .range(fromExp, fromExp + BATCH_SIZE - 1);

      if (classId) {
        q = q.eq("classId", classId);
      }
      if (search) {
        q = q.ilike("name", `%${search}%`);
      }

      const { data: chunk, error } = await q;
      if (error) {
        return { success: false, students: [], error: error.message };
      }
      if (chunk && chunk.length > 0) {
        exportRaw.push(...chunk);
        if (chunk.length < BATCH_SIZE) {
          hasMoreExp = false;
        } else {
          fromExp += BATCH_SIZE;
        }
      } else {
        hasMoreExp = false;
      }
    }

    const students = exportRaw.map((s: any) => ({
      id: s.id,
      name: s.name,
      surname: s.surname,
      rollNumber: s.rollNumber,
      email: s.email,
      phone: s.phone,
      bloodType: s.bloodType,
      parentName: s.parent
        ? `${s.parent.name || ""} ${s.parent.surname || ""}`.trim()
        : "N/A",
    }));

    return { success: true, students };
  } catch (err: any) {
    console.error("exportStudentsForPdf error:", err);
    return {
      success: false,
      students: [],
      error: err?.message || "Failed to export students",
    };
  }
}
