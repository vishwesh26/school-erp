"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { exportStudentsForPdf } from "@/lib/studentExportActions";

interface Student {
  id: string;
  name: string;
  surname?: string;
  rollNumber?: string;
  email?: string;
  phone?: string;
  bloodType?: string;
  parentName?: string;
  parent?: {
    name?: string;
    surname?: string;
  };
}

interface StudentListDownloadButtonProps {
  students?: Student[];
  className: string;
  classId?: string;
  search?: string;
  isAlumniView?: boolean;
  academicYearId?: string;
  totalCount?: number;
}

const StudentListDownloadButton = ({
  students: initialStudents,
  className,
  classId,
  search,
  isAlumniView,
  academicYearId,
  totalCount,
}: StudentListDownloadButtonProps) => {
  const pdfExportComponent = useRef<HTMLDivElement>(null);
  const [students, setStudents] = useState<Student[]>(initialStudents || []);
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    if (typeof window === "undefined" || loading) return;
    setLoading(true);

    try {
      let listToPrint = students;
      if (!initialStudents || initialStudents.length === 0) {
        const res = await exportStudentsForPdf({
          classId,
          search,
          isAlumniView,
          academicYearId,
        });
        if (!res.success || res.students.length === 0) {
          alert(res.error || "No students found to export.");
          return;
        }
        listToPrint = res.students;
        setStudents(res.students);
        // Wait for React to paint the hidden table before capturing with html2canvas
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      if (listToPrint.length === 0) return;

      const html2pdf = (await import("html2pdf.js")).default;
      const element = pdfExportComponent.current;
      if (!element) return;

      const wrapper = element.parentElement;
      if (wrapper) wrapper.style.display = "block";

      const formattedClassName = className
        ? className.replace(/[^a-zA-Z0-9]/g, "_")
        : "Class";

      const opt = {
        margin: 8,
        filename: `${formattedClassName}_Student_List.pdf`,
        image: { type: "jpeg" as const, quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, windowWidth: 1400 },
        jsPDF: {
          unit: "mm" as const,
          format: "a4" as const,
          orientation: "landscape" as const,
        },
      };

      await html2pdf().set(opt).from(element).save();

      if (wrapper) wrapper.style.display = "none";
    } catch (err) {
      console.error("Error exporting student list PDF:", err);
      alert("Failed to generate PDF. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const disabled = loading || (typeof totalCount === "number" ? totalCount === 0 : initialStudents?.length === 0);

  return (
    <>
      <button
        type="button"
        onClick={handleDownload}
        disabled={disabled}
        className="flex items-center gap-2 bg-lamaSky text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold hover:bg-opacity-90 disabled:opacity-50 transition-all shadow-sm active:scale-95"
      >
        {loading ? (
          <>
            <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span>Preparing PDF...</span>
          </>
        ) : (
          <>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" x2="12" y1="15" y2="3" />
            </svg>
            <span>Download PDF</span>
          </>
        )}
      </button>

      {/* Hidden PDF Template (populated lazily on click) */}
      {students.length > 0 && (
        <div style={{ display: "none" }}>
          <div
            ref={pdfExportComponent}
            className="pt-2 px-10 pb-10 text-black bg-white"
            style={{ fontFamily: "'Times New Roman', serif" }}
          >
            {/* Header: Logo Left, Name Center */}
            <div className="relative mb-6 pb-2 border-b-2 border-gray-800">
              <div
                style={{
                  position: "absolute",
                  left: "0",
                  top: "-5px",
                  width: "80px",
                  height: "80px",
                }}
              >
                <Image
                  src="/logo.png"
                  alt="Logo"
                  width={80}
                  height={80}
                  className="object-contain"
                />
              </div>
              <div className="text-center pt-0">
                <h1
                  className="text-2xl font-bold uppercase"
                  style={{ margin: "0 90px", lineHeight: "1.2" }}
                >
                  DR CYRUS POONAWALLA ENGLISH MEDIUM SCHOOL
                </h1>
                <p className="text-xs font-semibold text-gray-700 mt-1">
                  Secondary &amp; Higher Secondary Section
                </p>
                <h2 className="text-lg font-bold mt-3 uppercase tracking-wider text-slate-900">
                  STUDENT INFORMATION REPORT — {className}
                </h2>
              </div>
            </div>

            {/* Metadata */}
            <div className="flex justify-between items-center mb-4 text-xs font-semibold text-gray-700">
              <div>
                <span>
                  Total Students:{" "}
                  <strong className="text-black">{students.length}</strong>
                </span>
              </div>
              <div>
                <span>Academic Session 2026-27</span>
              </div>
            </div>

            {/* Table */}
            <table className="w-full text-center border-collapse border-[1px] border-slate-950 text-[9pt]">
              <thead>
                <tr className="bg-slate-100 font-bold uppercase">
                  <th className="p-2 border border-slate-950 w-10">Sr</th>
                  <th className="p-2 border border-slate-950 w-20">Roll No</th>
                  <th className="p-2 border border-slate-950 text-left pl-3">
                    Student Name
                  </th>
                  <th className="p-2 border border-slate-950 text-left pl-3">
                    Father Name
                  </th>
                  <th className="p-2 border border-slate-950 w-28">Contact No</th>
                  <th className="p-2 border border-slate-950 text-left pl-3">
                    Email ID
                  </th>
                  <th className="p-2 border border-slate-950 w-24">Blood Group</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student, idx) => {
                  const fatherName =
                    student.parentName ||
                    (student.parent
                      ? `${student.parent.name || ""} ${
                          student.parent.surname || ""
                        }`.trim()
                      : null) ||
                    "N/A";
                  return (
                    <tr
                      key={student.id || idx}
                      className={idx % 2 === 1 ? "bg-slate-50" : ""}
                    >
                      <td className="p-2 border border-slate-950 font-semibold">
                        {idx + 1}
                      </td>
                      <td className="p-2 border border-slate-950 font-semibold">
                        {student.rollNumber || "N/A"}
                      </td>
                      <td className="p-2 border border-slate-950 text-left pl-3 font-semibold">
                        {student.name} {student.surname || ""}
                      </td>
                      <td className="p-2 border border-slate-950 text-left pl-3 font-semibold">
                        {fatherName}
                      </td>
                      <td className="p-2 border border-slate-950 font-semibold">
                        {student.phone || "N/A"}
                      </td>
                      <td className="p-2 border border-slate-950 text-left pl-3 font-semibold">
                        {student.email || "N/A"}
                      </td>
                      <td className="p-2 border border-slate-950 font-bold">
                        {student.bloodType || "N/A"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Footer */}
            <div className="mt-12 flex justify-between items-end">
              <div className="text-center">
                <div className="w-44 border-b border-black mb-1"></div>
                <p className="text-xs font-bold">Class Teacher Signature</p>
              </div>
              <div className="text-center">
                <div className="w-44 border-b border-black mb-1"></div>
                <p className="text-xs font-bold">Principal Signature</p>
              </div>
            </div>

            <div className="mt-6 text-[8pt] text-gray-400">
              Generated on {new Date().toLocaleDateString()}{" "}
              {new Date().toLocaleTimeString()}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default StudentListDownloadButton;
