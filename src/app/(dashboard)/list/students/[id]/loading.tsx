export default function StudentDetailLoading() {
  return (
    <div className="flex-1 p-4 flex flex-col gap-4 animate-pulse">
      <div className="h-9 w-36 bg-slate-200 rounded-xl" />
      <div className="flex flex-col gap-4 xl:flex-row">
        <div className="w-full xl:w-2/3 flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="bg-slate-200 rounded-2xl h-48 flex-1" />
            <div className="flex-1 grid grid-cols-2 gap-4">
              <div className="bg-slate-200 rounded-md h-20" />
              <div className="bg-slate-200 rounded-md h-20" />
              <div className="bg-slate-200 rounded-md h-20" />
              <div className="bg-slate-200 rounded-md h-20" />
            </div>
          </div>
          <div className="bg-slate-200 rounded-md h-[420px]" />
        </div>
        <div className="w-full xl:w-1/3 flex flex-col gap-4">
          <div className="bg-slate-200 rounded-md h-40" />
          <div className="bg-slate-200 rounded-md h-64" />
        </div>
      </div>
    </div>
  );
}
