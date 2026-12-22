import FormContainer from "@/components/FormContainer";
import Pagination from "@/components/Pagination";
import TeacherDirectoryControls from "@/components/teachers/TeacherDirectoryControls";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { getCachedClasses, getCachedSubjects } from "@/lib/cachedQueries";
import { ITEM_PER_PAGE } from "@/lib/settings";
import { formatClassName } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";

const getInitials = (name?: string, surname?: string) => {
  const first = (name || "").trim().charAt(0);
  const last = (surname || "").trim().charAt(0);
  return (first + last).toUpperCase() || "T";
};

const TeacherListPage = async ({
  searchParams,
}: {
  searchParams: { [key: string]: string | undefined };
}) => {
  const supabase = createClient();
  const {
    page,
    search = "",
    subjectId = "",
    classId = "",
    status = "all",
    sort = "name_asc",
    view = "table",
  } = searchParams;

  const currentPage = Math.max(1, parseInt(page || "1", 10) || 1);

  const [user, { data: rawTeachers, error }, allSubjects, allClasses] =
    await Promise.all([
      getAuthUser(),
      supabase
        .from("Teacher")
        .select(
          "id, username, name, surname, email, phone, address, bloodType, sex, birthday, _SubjectToTeacher(A, Subject(id, name)), Class(id, name, gradeId)"
        )
        .order("name", { ascending: true }),
      getCachedSubjects(),
      getCachedClasses(),
    ]);

  if (error) console.error("Teacher List Error:", error);

  const role = user?.user_metadata?.role || "";
  const isAdmin = role === "admin";

  // Normalize teacher records once
  const normalizedTeachers = (rawTeachers || []).map((t: any) => {
    const subjectsList = (t._SubjectToTeacher || [])
      .map((st: any) => st.Subject || (st.A ? { id: st.A, name: "" } : null))
      .filter((s: any) => s && s.id)
      .sort((a: any, b: any) => (a.name || "").localeCompare(b.name || ""));

    const classesList = (t.Class || [])
      .filter((c: any) => c && c.id)
      .sort((a: any, b: any) =>
        (a.name || "").localeCompare(b.name || "", undefined, { numeric: true })
      );

    return {
      ...t,
      fullName: `${t.name || ""} ${t.surname || ""}`.trim(),
      subjectsList,
      subjectIds: subjectsList.map((s: any) => s.id),
      classesList,
      classIds: classesList.map((c: any) => c.id),
    };
  });

  // Live summary counts across the entire faculty
  const counts = {
    all: normalizedTeachers.length,
    classTeachers: normalizedTeachers.filter((t) => t.classesList.length > 0).length,
    withSubjects: normalizedTeachers.filter((t) => t.subjectsList.length > 0).length,
    unassigned: normalizedTeachers.filter(
      (t) => t.subjectsList.length === 0 && t.classesList.length === 0
    ).length,
  };

  // Apply filters
  const q = search.trim().toLowerCase();
  const parsedSubjectId = subjectId ? parseInt(subjectId, 10) : null;
  const parsedClassId = classId ? parseInt(classId, 10) : null;

  let filtered = normalizedTeachers.filter((t) => {
    if (q) {
      const hay = [t.fullName, t.username, t.email, t.phone, t.address]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    if (status === "class_teacher" && t.classesList.length === 0) return false;
    if (status === "with_subjects" && t.subjectsList.length === 0) return false;
    if (
      status === "unassigned" &&
      (t.subjectsList.length > 0 || t.classesList.length > 0)
    ) {
      return false;
    }

    if (parsedSubjectId && !t.subjectIds.includes(parsedSubjectId)) return false;
    if (parsedClassId && !t.classIds.includes(parsedClassId)) return false;

    return true;
  });

  // Apply sorting
  filtered = [...filtered].sort((a, b) => {
    switch (sort) {
      case "name_desc":
        return b.fullName.localeCompare(a.fullName);
      case "id_asc":
        return (a.username || "").localeCompare(b.username || "", undefined, {
          numeric: true,
        });
      case "subjects_desc":
        return (
          b.subjectsList.length - a.subjectsList.length ||
          a.fullName.localeCompare(b.fullName)
        );
      case "classes_desc":
        return (
          b.classesList.length - a.classesList.length ||
          a.fullName.localeCompare(b.fullName)
        );
      case "name_asc":
      default:
        return a.fullName.localeCompare(b.fullName);
    }
  });

  const totalFiltered = filtered.length;
  const startIdx = (currentPage - 1) * ITEM_PER_PAGE;
  const endIdx = startIdx + ITEM_PER_PAGE;
  const pageTeachersRaw = filtered.slice(startIdx, endIdx);

  // Fetch photos ONLY for the visible page rows to keep page loads fast & egress low
  const pageIds = pageTeachersRaw.map((t) => t.id);
  let imgMap = new Map<string, string | null>();
  if (pageIds.length > 0) {
    const { data: imgs } = await supabase
      .from("Teacher")
      .select("id, img")
      .in("id", pageIds);
    (imgs || []).forEach((row: any) => {
      imgMap.set(row.id, row.img || null);
    });
  }

  const pageTeachers = pageTeachersRaw.map((t) => ({
    ...t,
    img: imgMap.get(t.id) || null,
    formData: {
      ...t,
      img: imgMap.get(t.id) || "",
      subjects: t.subjectIds,
      classes: t.classIds,
    },
  }));

  const showingFrom = totalFiltered === 0 ? 0 : startIdx + 1;
  const showingTo = Math.min(endIdx, totalFiltered);

  const renderAvatar = (item: any, sizeClass: string = "w-10 h-10") => {
    if (item.img) {
      return (
        <Image
          src={item.img}
          alt={item.fullName}
          width={48}
          height={48}
          className={`${sizeClass} rounded-xl object-cover border border-slate-200 shadow-2xs shrink-0`}
        />
      );
    }
    return (
      <div
        className={`${sizeClass} rounded-xl bg-gradient-to-tr from-[#4e282c] via-[#7c2f34] to-[#f16122] text-white font-black text-xs flex items-center justify-center shadow-2xs shrink-0`}
      >
        {getInitials(item.name, item.surname)}
      </div>
    );
  };

  const renderActions = (item: any) => (
    <div className="flex items-center gap-1.5">
      <Link
        href={`/list/teachers/${item.id}`}
        prefetch={false}
        title="View Profile"
        className="w-8 h-8 flex items-center justify-center rounded-full bg-sky-50 text-sky-600 hover:bg-sky-600 hover:text-white border border-sky-200/70 transition-all shadow-2xs"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2}
          stroke="currentColor"
          className="w-4 h-4"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
          />
        </svg>
      </Link>
      {isAdmin && (
        <>
          <FormContainer table="teacher" type="update" data={item.formData} />
          <FormContainer table="teacher" type="delete" id={item.id} />
        </>
      )}
    </div>
  );

  return (
    <div className="p-3 sm:p-5 flex flex-col gap-4 max-w-[1600px] mx-auto w-full">
      {/* MAIN CONTAINER */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-xs p-4 sm:p-6 flex flex-col gap-5">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#f16122]" />
              <h1 className="text-lg sm:text-2xl font-black text-[#4e282c] tracking-tight">
                Faculty &amp; Teachers Directory
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5 pl-4">
              {totalFiltered === 0
                ? "No matching faculty records"
                : `Showing ${showingFrom}–${showingTo} of ${totalFiltered} teacher${
                    totalFiltered === 1 ? "" : "s"
                  }`}
              {totalFiltered !== counts.all && ` (filtered from ${counts.all})`}
            </p>
          </div>

          {isAdmin && (
            <div className="flex items-center gap-2.5 self-start sm:self-auto">
              <span className="text-xs font-bold text-slate-600 hidden sm:inline">
                Add Teacher
              </span>
              <FormContainer table="teacher" type="create" />
            </div>
          )}
        </div>

        {/* SUMMARY KPI CARDS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Link
            href="/list/teachers"
            prefetch={false}
            className="rounded-2xl p-3.5 sm:p-4 bg-gradient-to-br from-[#4e282c] to-[#6a2a30] text-white shadow-xs hover:scale-[1.01] transition-transform border border-[#4e282c]/20"
          >
            <p className="text-[10px] font-black uppercase tracking-wider text-white/75">
              Total Faculty
            </p>
            <p className="text-2xl sm:text-3xl font-black mt-1">{counts.all}</p>
            <p className="text-[11px] font-medium text-white/70 mt-0.5">
              Registered staff members
            </p>
          </Link>

          <Link
            href="/list/teachers?status=class_teacher"
            prefetch={false}
            className="rounded-2xl p-3.5 sm:p-4 bg-gradient-to-br from-[#f16122] to-[#d94d14] text-white shadow-xs hover:scale-[1.01] transition-transform border border-[#f16122]/20"
          >
            <p className="text-[10px] font-black uppercase tracking-wider text-white/80">
              Class Teachers
            </p>
            <p className="text-2xl sm:text-3xl font-black mt-1">
              {counts.classTeachers}
            </p>
            <p className="text-[11px] font-medium text-white/80 mt-0.5">
              Supervising assigned classes
            </p>
          </Link>

          <Link
            href="/list/teachers?status=with_subjects"
            prefetch={false}
            className="rounded-2xl p-3.5 sm:p-4 bg-indigo-50/90 text-indigo-950 hover:bg-indigo-100/80 transition-colors border border-indigo-200/70"
          >
            <p className="text-[10px] font-black uppercase tracking-wider text-indigo-600">
              Subject Assigned
            </p>
            <p className="text-2xl sm:text-3xl font-black mt-1 text-indigo-900">
              {counts.withSubjects}
            </p>
            <p className="text-[11px] font-medium text-indigo-700/80 mt-0.5">
              Linked to 1+ subjects
            </p>
          </Link>

          <Link
            href="/list/teachers?status=unassigned"
            prefetch={false}
            className={`rounded-2xl p-3.5 sm:p-4 transition-colors border ${
              counts.unassigned > 0
                ? "bg-amber-50/90 text-amber-950 border-amber-200/80 hover:bg-amber-100/70"
                : "bg-emerald-50/90 text-emerald-950 border-emerald-200/80 hover:bg-emerald-100/70"
            }`}
          >
            <p
              className={`text-[10px] font-black uppercase tracking-wider ${
                counts.unassigned > 0 ? "text-amber-700" : "text-emerald-700"
              }`}
            >
              Unassigned
            </p>
            <p
              className={`text-2xl sm:text-3xl font-black mt-1 ${
                counts.unassigned > 0 ? "text-amber-900" : "text-emerald-900"
              }`}
            >
              {counts.unassigned}
            </p>
            <p
              className={`text-[11px] font-medium mt-0.5 ${
                counts.unassigned > 0
                  ? "text-amber-700/80"
                  : "text-emerald-700/80"
              }`}
            >
              {counts.unassigned > 0
                ? "Needs subject/class"
                : "All staff organized"}
            </p>
          </Link>
        </div>

        {/* FILTER / SORT / SEARCH / VIEW CONTROLS */}
        <TeacherDirectoryControls
          subjects={allSubjects}
          classes={allClasses}
          counts={counts}
        />

        {/* EMPTY STATE */}
        {pageTeachers.length === 0 ? (
          <div className="py-14 px-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 text-center flex flex-col items-center gap-2.5">
            <div className="w-12 h-12 rounded-2xl bg-[#f4eaea] text-[#4e282c] flex items-center justify-center text-xl">
              👩‍🏫
            </div>
            <h3 className="text-sm font-extrabold text-slate-800">
              No teachers found
            </h3>
            <p className="text-xs text-slate-500 max-w-sm">
              Try adjusting your search query, subject/class filter, or status tab.
            </p>
            <Link
              href="/list/teachers"
              prefetch={false}
              className="mt-1 px-4 py-2 rounded-xl bg-[#4e282c] text-white text-xs font-bold hover:opacity-90 transition"
            >
              Clear All Filters
            </Link>
          </div>
        ) : view === "grid" ? (
          /* CARD GRID VIEW */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {pageTeachers.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200/80 bg-white hover:border-[#f16122]/40 hover:shadow-md transition-all p-4 flex flex-col gap-3.5"
              >
                {/* Top Identity */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {renderAvatar(item, "w-12 h-12")}
                    <div className="min-w-0">
                      <Link
                        href={`/list/teachers/${item.id}`}
                        prefetch={false}
                        className="text-sm font-extrabold text-slate-900 hover:text-[#f16122] transition-colors truncate block"
                      >
                        {item.fullName || "Unnamed Teacher"}
                      </Link>
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[10px] font-bold">
                        {item.username || "No ID"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Contact Info */}
                <div className="flex flex-col gap-1 text-xs text-slate-600 bg-slate-50/80 rounded-xl p-2.5 border border-slate-100">
                  <div className="truncate" title={item.email || ""}>
                    <span className="font-semibold text-slate-400 mr-1.5">Email:</span>
                    {item.email || "—"}
                  </div>
                  <div className="truncate">
                    <span className="font-semibold text-slate-400 mr-1.5">Phone:</span>
                    {item.phone ? (
                      <a
                        href={`tel:${item.phone}`}
                        className="hover:text-[#f16122] font-medium"
                      >
                        {item.phone}
                      </a>
                    ) : (
                      "—"
                    )}
                  </div>
                </div>

                {/* Subjects */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Subjects ({item.subjectsList.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {item.subjectsList.length > 0 ? (
                      item.subjectsList.slice(0, 4).map((s: any) => (
                        <span
                          key={s.id}
                          className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-bold"
                        >
                          {s.name || `Subject ${s.id}`}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">
                        No subjects assigned
                      </span>
                    )}
                    {item.subjectsList.length > 4 && (
                      <span
                        title={item.subjectsList
                          .slice(4)
                          .map((s: any) => s.name)
                          .join(", ")}
                        className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold"
                      >
                        +{item.subjectsList.length - 4} more
                      </span>
                    )}
                  </div>
                </div>

                {/* Supervised Classes */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Supervised Classes ({item.classesList.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {item.classesList.length > 0 ? (
                      item.classesList.map((c: any) => (
                        <Link
                          key={c.id}
                          href={`/list/classes?gradeId=${c.gradeId}&classId=${c.id}`}
                          prefetch={false}
                          className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200/80 hover:bg-amber-100 text-[11px] font-bold transition-colors"
                        >
                          {formatClassName(c.name)}
                        </Link>
                      ))
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">
                        None
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between">
                  <Link
                    href={`/list/teachers/${item.id}`}
                    prefetch={false}
                    className="text-xs font-bold text-[#4e282c] hover:text-[#f16122] transition-colors"
                  >
                    Open Profile →
                  </Link>
                  {renderActions(item)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* ORGANIZED TABLE VIEW */
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/90 text-slate-500 uppercase text-[10px] font-black tracking-wider">
                  <th className="py-3.5 px-4">Faculty Member</th>
                  <th className="py-3.5 px-3 hidden md:table-cell">Teacher ID</th>
                  <th className="py-3.5 px-3 hidden md:table-cell">Subjects</th>
                  <th className="py-3.5 px-3 hidden sm:table-cell">Classes</th>
                  <th className="py-3.5 px-3 hidden lg:table-cell">Contact</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {pageTeachers.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-[#fdece7]/35 even:bg-slate-50/40 transition-colors"
                  >
                    {/* Faculty Member */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        {renderAvatar(item, "w-10 h-10")}
                        <div className="min-w-0">
                          <Link
                            href={`/list/teachers/${item.id}`}
                            prefetch={false}
                            className="font-bold text-slate-900 hover:text-[#f16122] transition-colors block truncate"
                          >
                            {item.fullName || "Unnamed Teacher"}
                          </Link>
                          <p
                            className="text-xs text-slate-500 truncate max-w-[220px]"
                            title={item.email || ""}
                          >
                            {item.email || "No email"}
                          </p>
                          {/* Compact mobile-only ID */}
                          <span className="md:hidden inline-block mt-0.5 text-[10px] font-mono font-bold text-slate-500">
                            ID: {item.username || "—"}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Teacher ID */}
                    <td className="py-3.5 px-3 hidden md:table-cell whitespace-nowrap">
                      <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-bold">
                        {item.username || "—"}
                      </span>
                    </td>

                    {/* Subjects Pills */}
                    <td className="py-3.5 px-3 hidden md:table-cell max-w-[240px]">
                      {item.subjectsList.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {item.subjectsList.slice(0, 3).map((s: any) => (
                            <span
                              key={s.id}
                              className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-bold"
                            >
                              {s.name || `Subject ${s.id}`}
                            </span>
                          ))}
                          {item.subjectsList.length > 3 && (
                            <span
                              title={item.subjectsList
                                .slice(3)
                                .map((s: any) => s.name)
                                .join(", ")}
                              className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold cursor-help"
                            >
                              +{item.subjectsList.length - 3}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-400 text-[11px] font-semibold">
                          Unassigned
                        </span>
                      )}
                    </td>

                    {/* Supervised Classes Pills */}
                    <td className="py-3.5 px-3 hidden sm:table-cell max-w-[180px]">
                      {item.classesList.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {item.classesList.map((c: any) => (
                            <Link
                              key={c.id}
                              href={`/list/classes?gradeId=${c.gradeId}&classId=${c.id}`}
                              prefetch={false}
                              className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200/80 hover:bg-amber-100 text-[11px] font-bold transition-colors whitespace-nowrap"
                            >
                              {formatClassName(c.name)}
                            </Link>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>

                    {/* Contact */}
                    <td className="py-3.5 px-3 hidden lg:table-cell max-w-[210px]">
                      <div className="flex flex-col gap-0.5">
                        {item.phone ? (
                          <a
                            href={`tel:${item.phone}`}
                            className="text-xs font-semibold text-slate-700 hover:text-[#f16122] transition-colors"
                          >
                            {item.phone}
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                        {item.address && (
                          <span
                            className="text-[11px] text-slate-400 truncate"
                            title={item.address}
                          >
                            {item.address}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4">
                      <div className="flex justify-end">{renderActions(item)}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* PAGINATION */}
        {totalFiltered > ITEM_PER_PAGE && (
          <Pagination page={currentPage} count={totalFiltered} />
        )}
      </div>
    </div>
  );
};

export default TeacherListPage;
