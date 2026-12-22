"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, useTransition } from "react";
import { formatClassName } from "@/lib/utils";

interface TeacherDirectoryControlsProps {
  subjects: { id: number; name: string }[];
  classes: { id: number; name: string }[];
  counts: {
    all: number;
    classTeachers: number;
    withSubjects: number;
    unassigned: number;
  };
}

const TeacherDirectoryControls = ({
  subjects,
  classes,
  counts,
}: TeacherDirectoryControlsProps) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const currentSearch = searchParams.get("search") || "";
  const currentSubject = searchParams.get("subjectId") || "";
  const currentClass = searchParams.get("classId") || "";
  const currentStatus = searchParams.get("status") || "all";
  const currentSort = searchParams.get("sort") || "name_asc";
  const currentView = searchParams.get("view") || "table";

  const [searchValue, setSearchValue] = useState(currentSearch);

  useEffect(() => {
    setSearchValue(currentSearch);
  }, [currentSearch]);

  const updateParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (!value || value === "all" && key === "status" || value === "name_asc" && key === "sort" || value === "table" && key === "view") {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    });
    // Reset pagination when filters/sort change
    if (!("page" in updates)) {
      params.delete("page");
    }
    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/list/teachers?${qs}` : "/list/teachers");
    });
  };

  // Debounced search update
  useEffect(() => {
    if (searchValue === currentSearch) return;
    const timer = setTimeout(() => {
      updateParams({ search: searchValue.trim() || null });
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchValue]);

  const hasActiveFilters = Boolean(
    currentSearch ||
      currentSubject ||
      currentClass ||
      currentStatus !== "all" ||
      currentSort !== "name_asc"
  );

  const sortedSubjects = [...subjects].sort((a, b) =>
    (a.name || "").localeCompare(b.name || "")
  );
  const sortedClasses = [...classes].sort((a, b) =>
    (a.name || "").localeCompare(b.name || "", undefined, { numeric: true })
  );

  const statusTabs = [
    { key: "all", label: "All Faculty", count: counts.all },
    { key: "class_teacher", label: "Class Teachers", count: counts.classTeachers },
    { key: "with_subjects", label: "Subject Assigned", count: counts.withSubjects },
    { key: "unassigned", label: "Unassigned", count: counts.unassigned },
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* STATUS FILTER TABS */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
        {statusTabs.map((tab) => {
          const active = currentStatus === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => updateParams({ status: tab.key })}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                active
                  ? "bg-[#4e282c] text-white border-[#4e282c] shadow-xs"
                  : "bg-slate-50/80 text-slate-600 border-slate-200/80 hover:bg-[#f4eaea] hover:text-[#4e282c]"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                  active
                    ? "bg-white/20 text-white"
                    : tab.key === "unassigned" && tab.count > 0
                    ? "bg-amber-100 text-amber-800"
                    : "bg-white text-slate-500 border border-slate-200/80"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}

        {isPending && (
          <span className="ml-auto text-[11px] font-semibold text-[#f16122] animate-pulse whitespace-nowrap">
            Updating...
          </span>
        )}
      </div>

      {/* SEARCH, FILTERS, SORT & VIEW SWITCH */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 bg-slate-50/80 border border-slate-200/70 rounded-2xl p-2.5 sm:p-3">
        {/* Search Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateParams({ search: searchValue.trim() || null });
          }}
          className="relative flex-1 min-w-[200px]"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2}
            stroke="currentColor"
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
            />
          </svg>
          <input
            type="text"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Search by name, ID, email, or phone..."
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#f16122]/40 focus:border-[#f16122] transition-all"
          />
          {searchValue && (
            <button
              type="button"
              onClick={() => {
                setSearchValue("");
                updateParams({ search: null });
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-sm font-bold"
            >
              ×
            </button>
          )}
        </form>

        {/* Filter & Sort Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={currentSubject}
            onChange={(e) => updateParams({ subjectId: e.target.value || null })}
            aria-label="Filter by subject"
            className="py-2 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#f16122]/40 focus:border-[#f16122] cursor-pointer"
          >
            <option value="">All Subjects</option>
            {sortedSubjects.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={currentClass}
            onChange={(e) => updateParams({ classId: e.target.value || null })}
            aria-label="Filter by supervised class"
            className="py-2 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#f16122]/40 focus:border-[#f16122] cursor-pointer"
          >
            <option value="">All Classes</option>
            {sortedClasses.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {formatClassName(c.name)}
              </option>
            ))}
          </select>

          <select
            value={currentSort}
            onChange={(e) => updateParams({ sort: e.target.value })}
            aria-label="Sort teachers"
            className="py-2 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#f16122]/40 focus:border-[#f16122] cursor-pointer"
          >
            <option value="name_asc">Sort: Name (A → Z)</option>
            <option value="name_desc">Sort: Name (Z → A)</option>
            <option value="id_asc">Sort: Teacher ID</option>
            <option value="subjects_desc">Sort: Most Subjects</option>
            <option value="classes_desc">Sort: Most Classes</option>
          </select>

          {/* Table / Grid View Toggle */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => updateParams({ view: "table" })}
              title="Table View"
              className={`p-1.5 rounded-lg transition-all ${
                currentView !== "grid"
                  ? "bg-[#4e282c] text-white shadow-2xs"
                  : "text-slate-400 hover:text-slate-700"
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => updateParams({ view: "grid" })}
              title="Card Grid View"
              className={`p-1.5 rounded-lg transition-all ${
                currentView === "grid"
                  ? "bg-[#4e282c] text-white shadow-2xs"
                  : "text-slate-400 hover:text-slate-700"
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z" />
              </svg>
            </button>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchValue("");
                startTransition(() => {
                  router.push(currentView === "grid" ? "/list/teachers?view=grid" : "/list/teachers");
                });
              }}
              className="py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/70 text-xs font-bold transition-all whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default TeacherDirectoryControls;
