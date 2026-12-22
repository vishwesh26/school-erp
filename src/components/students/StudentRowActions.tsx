"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useFormState } from "react-dom";
import { toast } from "react-toastify";
import { deleteStudent } from "@/lib/actions";
import {
  getStudentEditPayload,
  getStudentTransferPayload,
} from "@/lib/studentDataActions";

const StudentForm = dynamic(() => import("../forms/StudentForm"), {
  loading: () => (
    <div className="py-12 text-center text-sm font-semibold text-slate-400">
      Loading student form...
    </div>
  ),
});

const TransferStudentForm = dynamic(
  () => import("../forms/TransferStudentForm"),
  {
    loading: () => (
      <div className="py-12 text-center text-sm font-semibold text-slate-400">
        Loading transfer form...
      </div>
    ),
  }
);

interface StudentRowActionsProps {
  studentId: string;
  gradeId?: number | null;
  classId?: number | null;
  role: string;
}

type ModalMode = "update" | "transfer" | "delete" | null;

const StudentRowActions = ({
  studentId,
  gradeId,
  classId,
  role,
}: StudentRowActionsProps) => {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<ModalMode>(null);
  const [loading, setLoading] = useState(false);
  const [editData, setEditData] = useState<any>(null);
  const [relatedData, setRelatedData] = useState<any>(null);

  const [deleteState, deleteFormAction] = useFormState(deleteStudent, {
    success: false,
    error: false,
  });

  useEffect(() => {
    if (deleteState.success) {
      toast("Student has been deleted!");
      setOpen(false);
      router.refresh();
    } else if (deleteState.error) {
      toast.error("Failed to delete student.");
    }
  }, [deleteState, router]);

  const canManage = role === "admin" || role === "teacher";
  const isAdmin = role === "admin";

  const openEdit = async () => {
    setMode("update");
    setOpen(true);
    setLoading(true);
    try {
      const res = await getStudentEditPayload(studentId);
      if (res.success) {
        setEditData(res.student);
        setRelatedData(res.relatedData);
      } else {
        toast.error(res.error || "Failed to load student details.");
        setOpen(false);
      }
    } catch {
      toast.error("Failed to load student details.");
      setOpen(false);
    } finally {
      setLoading(false);
    }
  };

  const openTransfer = async () => {
    setMode("transfer");
    setOpen(true);
    setLoading(true);
    try {
      const res = await getStudentTransferPayload();
      if (res.success) {
        setEditData({ id: studentId, gradeId, classId });
        setRelatedData(res.relatedData);
      } else {
        toast.error(res.error || "Failed to load classes.");
        setOpen(false);
      }
    } catch {
      toast.error("Failed to load classes.");
      setOpen(false);
    } finally {
      setLoading(false);
    }
  };

  const openDelete = () => {
    setMode("delete");
    setOpen(true);
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <Link href={`/list/students/${studentId}`} prefetch={false}>
          <button
            type="button"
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

        {canManage && (
          <>
            <button
              type="button"
              onClick={openEdit}
              title="Edit Student"
              className="w-8 h-8 flex items-center justify-center rounded-full bg-lamaSky hover:brightness-95 transition-all shadow-2xs"
            >
              <Image src="/update.png" alt="Edit" width={15} height={15} />
            </button>
            <button
              type="button"
              onClick={openTransfer}
              title="Transfer Student"
              className="w-8 h-8 flex items-center justify-center rounded-full bg-amber-100 text-amber-700 hover:bg-amber-200 transition-all shadow-2xs"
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
                  d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"
                />
              </svg>
            </button>
          </>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={openDelete}
            title="Delete Student"
            className="w-8 h-8 flex items-center justify-center rounded-full bg-lamaPurple hover:brightness-95 transition-all shadow-2xs"
          >
            <Image src="/delete.png" alt="Delete" width={15} height={15} />
          </button>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl relative w-full md:w-[75%] lg:w-[60%] xl:w-[50%] 2xl:w-[42%] max-h-[90vh] overflow-y-auto shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute top-4 right-4 cursor-pointer w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold"
              aria-label="Close modal"
            >
              ×
            </button>

            {loading ? (
              <div className="py-14 flex flex-col items-center gap-3 text-slate-500">
                <div className="w-8 h-8 border-4 border-[#f16122] border-t-transparent rounded-full animate-spin" />
                <span className="text-xs font-bold">Loading student data...</span>
              </div>
            ) : mode === "update" && editData ? (
              <StudentForm
                type="update"
                data={editData}
                setOpen={setOpen}
                relatedData={relatedData}
              />
            ) : mode === "transfer" && editData ? (
              <TransferStudentForm
                type="transfer"
                data={editData}
                setOpen={setOpen}
                relatedData={relatedData}
              />
            ) : mode === "delete" ? (
              <form action={deleteFormAction} className="p-4 flex flex-col gap-4">
                <input type="text" name="id" defaultValue={studentId} hidden />
                <span className="text-center font-semibold text-slate-800">
                  All data will be lost. Are you sure you want to delete this student?
                </span>
                <button
                  type="submit"
                  className="bg-red-700 hover:bg-red-800 text-white py-2.5 px-5 rounded-xl border-none w-max self-center font-bold text-sm"
                >
                  Delete
                </button>
              </form>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
};

export default StudentRowActions;
