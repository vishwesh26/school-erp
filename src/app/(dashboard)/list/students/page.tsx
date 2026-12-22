import FormContainer from "@/components/FormContainer";
import Pagination from "@/components/Pagination";
import Table from "@/components/Table";
import TableSearch from "@/components/TableSearch";

import { createClient, getAuthUser } from "@/lib/supabase/server";
import { getCachedAcademicYears, getCachedClassName } from "@/lib/cachedQueries";
import { ITEM_PER_PAGE } from "@/lib/settings";
import Image from "next/image";
import Link from "next/link";
import GradeSelect from "@/components/drill-down/GradeSelect";
import ClassSelect from "@/components/drill-down/ClassSelect";
import StudentListDownloadButton from "@/components/StudentListDownloadButton";
import StudentCredentialsPDFModal from "@/components/StudentCredentialsPDFModal";
import { formatGrade, formatClassName } from "@/lib/utils";

const STUDENT_LIST_SELECT =
  "id, username, name, surname, rollNumber, email, phone, address, img, bloodType, sex, birthday, gradeId, classId, parentId, motherName, aadharNo, placeOfBirth, taluka, district, nationality, religion, caste, isST, classAdmitted, lastDateAttendance, examTaken, examResult, isFailed, qualifiedPromotion, duesPaidUpTo, feeConcession, workingDays, presentDays, isNcc, extraCurricular, conduct, dateApplication, dateIssue, reasonLeaving, remarks, stateStudentId, pen, apaarId, Class(id, name), grade:Grade!gradeId(level)";

const StudentListPage = async ({
  searchParams,
}: {
  searchParams: { [key: string]: string | undefined };
}) => {
  const { gradeId, classId, view, academicYearId, page, ...queryParams } = searchParams;

  const isAlumniView = view === "alumni";
  const supabase = createClient();

  // If Alumni View and no Year selected, show Year Selection (cached)
  if (isAlumniView && !academicYearId) {
    const years = await getCachedAcademicYears();
    return (
      <div className="p-4 bg-white rounded-md m-4 mt-0">
        <div className="flex items-center gap-4 mb-4">
          <Link href="?" prefetch={false} className="text-blue-500 hover:underline">
            ← Back to Grades
          </Link>
          <h1 className="text-xl uppercase tracking-tight font-black">Select Graduation Year</h1>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {years?.map((year: any) => (
            <Link
              key={year.id}
              href={`?view=alumni&academicYearId=${year.id}`}
              prefetch={false}
              className="p-6 bg-purple-50 rounded-md hover:bg-purple-100 transition-colors flex flex-col items-center justify-center cursor-pointer shadow-sm border border-purple-100 group"
            >
              <span className="text-2xl font-black text-purple-700">
                {year?.name ? year.name.replace("-", "/") : ""}
              </span>
              <span className="text-xs text-purple-400 font-bold mt-1 group-hover:text-purple-500">
                View passed out students
              </span>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  if (!gradeId && !isAlumniView && !queryParams.search) {
    return <GradeSelect />;
  }

  if (!isAlumniView && gradeId && !classId && !queryParams.search) {
    return <ClassSelect gradeId={gradeId} />;
  }

  const p = Math.max(1, page ? parseInt(page, 10) || 1 : 1);
  const from = (p - 1) * ITEM_PER_PAGE;
  const to = from + ITEM_PER_PAGE - 1;

  // Build paginated list query ONLY (PDF export is lazy-loaded on click)
  let query: any;
  if (isAlumniView) {
    query = supabase
      .from("StudentHistory")
      .select(`id, status, Student(${STUDENT_LIST_SELECT}), Class(id, name)`, {
        count: "exact",
      })
      .eq("status", "Passed Out")
      .eq("academicYearId", academicYearId);
  } else {
    query = supabase
      .from("Student")
      .select(STUDENT_LIST_SELECT, { count: "exact" });
    if (classId) {
      query = query.eq("classId", classId);
    }
    query = query.order("rollNumber", { ascending: true });
  }

  if (queryParams.search) {
    if (isAlumniView) {
      query = query.ilike("Student.name", `%${queryParams.search}%`);
    } else {
      query = query.ilike("name", `%${queryParams.search}%`);
    }
  }

  const getDisplayLabel = async (): Promise<string> => {
    if (!isAlumniView) {
      return classId ? getCachedClassName(classId) : "All Classes";
    }
    const years = await getCachedAcademicYears();
    const yearData = years.find((y: any) => String(y.id) === String(academicYearId));
    return `Alumni ${yearData?.name?.replace("-", "/") || ""}`;
  };

  const [user, { data: rawData, count, error }, classNameForDisplay] =
    await Promise.all([
      getAuthUser(),
      query.range(from, to),
      getDisplayLabel(),
    ]);

  // Normalize data shape for renderRow
  const data = isAlumniView
    ? (rawData as any[])?.map((history) => ({
        ...history.Student,
        Class: history.Class,
        status: history.status,
      }))
    : rawData;

  const role = user?.user_metadata?.role || "";

  if (error) {
    console.error(error);
  }

  const columns = [
    {
      header: "Info",
      accessor: "info",
    },
    {
      header: "Student ID",
      accessor: "studentId",
      className: "hidden md:table-cell",
    },
    {
      header: "Grade",
      accessor: "grade",
      className: "hidden md:table-cell",
    },
    {
      header: "Phone",
      accessor: "phone",
      className: "hidden lg:table-cell",
    },
    {
      header: "Address",
      accessor: "address",
      className: "hidden lg:table-cell",
    },
    ...(["admin", "teacher"].includes(role)
      ? [
          {
            header: "Actions",
            accessor: "action",
          },
        ]
      : []),
  ];

  const renderRow = (item: any) => (
    <tr
      key={item.id}
      className="border-b border-gray-200 even:bg-slate-50 text-sm hover:bg-lamaPurpleLight"
    >
      <td className="flex items-center gap-4 p-4">
        <Image
          src={item.img || "/noAvatar.png"}
          alt={item.name || "Student"}
          width={40}
          height={40}
          loading="lazy"
          className="md:hidden xl:block w-10 h-10 rounded-full object-cover shrink-0"
        />
        <div className="flex flex-col min-w-0">
          <h3 className="font-semibold truncate">
            {item.name} {item.surname || ""}
          </h3>
          <p className="text-xs text-gray-500">
            {formatClassName(item.Class?.name)}
            {item.rollNumber ? ` • Roll ${item.rollNumber}` : ""}
          </p>
        </div>
      </td>
      <td className="hidden md:table-cell px-4">{item.username}</td>
      <td className="hidden md:table-cell px-4">
        {item.grade?.level !== undefined
          ? formatGrade(item.grade.level)
          : formatGrade(item.Class?.name)}
      </td>
      <td className="hidden lg:table-cell px-4">{item.phone || "—"}</td>
      <td className="hidden lg:table-cell px-4 truncate max-w-[200px]" title={item.address || ""}>
        {item.address || "—"}
      </td>
      <td className="px-4">
        <div className="flex items-center gap-2">
          <Link href={`/list/students/${item.id}`} prefetch={false}>
            <button
              className="w-8 h-8 flex items-center justify-center rounded-full bg-sky-50 text-sky-600 hover:bg-sky-600 hover:text-white border border-sky-200/70 transition-all duration-200 shadow-2xs hover:scale-105 active:scale-95"
              title="View Profile"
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
                  d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
            </button>
          </Link>
          {["admin", "teacher"].includes(role) && (
            <>
              <FormContainer table="student" type="update" data={item} />
              <FormContainer
                table="student"
                type="transfer"
                data={{ id: item.id, gradeId: item.gradeId, classId: item.classId }}
              />
            </>
          )}
          {role === "admin" && (
            <FormContainer table="student" type="delete" id={item.id} />
          )}
        </div>
      </td>
    </tr>
  );

  return (
    <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex-1 m-4 mt-0">
      {/* TOP */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href={
              isAlumniView
                ? academicYearId
                  ? "?view=alumni"
                  : "?"
                : gradeId
                ? `?gradeId=${gradeId}`
                : `?`
            }
            prefetch={false}
            className="text-[#4e282c] hover:text-[#f16122] bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors"
          >
            ←{" "}
            {isAlumniView
              ? academicYearId
                ? "Change Year"
                : "Back to Grades"
              : gradeId && classId
              ? "Change Class"
              : "Back to Grades"}
          </Link>
          <div>
            <h1 className="hidden md:block text-lg font-black uppercase tracking-tight leading-tight text-slate-900">
              {isAlumniView
                ? classNameForDisplay
                : `${formatClassName(classNameForDisplay)} Students`}
            </h1>
            <p className="text-[11px] font-semibold text-slate-400">
              {count || 0} student{count === 1 ? "" : "s"} total
            </p>
          </div>
        </div>
        <div className="flex flex-col md:flex-row items-center gap-3 w-full lg:w-auto">
          <TableSearch />
          <div className="flex flex-wrap items-center gap-2 self-end">
            <StudentListDownloadButton
              className={classNameForDisplay}
              classId={classId}
              search={queryParams.search}
              isAlumniView={isAlumniView}
              academicYearId={academicYearId}
              totalCount={count || 0}
            />
            {role === "admin" && (
              <StudentCredentialsPDFModal
                initialClassId={classId}
                initialClassName={classNameForDisplay}
              />
            )}
            {["admin", "teacher"].includes(role) && (
              <FormContainer table="student" type="create" />
            )}
          </div>
        </div>
      </div>
      {/* LIST */}
      <Table columns={columns} renderRow={renderRow} data={data || []} />
      {/* PAGINATION */}
      <Pagination page={p} count={count || 0} />
    </div>
  );
};

export default StudentListPage;
