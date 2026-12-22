import Image from "next/image";
import CountChart from "./CountChart";
import { createClient } from "@/lib/supabase/server";

const CountChartContainer = async () => {
  const supabase = createClient();
  const [{ count: boys }, { count: girls }] = await Promise.all([
    supabase.from('Student').select('id', { count: 'exact', head: true }).eq('sex', 'MALE'),
    supabase.from('Student').select('id', { count: 'exact', head: true }).eq('sex', 'FEMALE'),
  ]);

  return (
    <div className="bg-white rounded-xl w-full h-full p-4">
      {/* TITLE */}
      <div className="flex justify-between items-center">
        <h1 className="text-lg font-semibold">Students</h1>
        <Image src="/moreDark.png" alt="" width={20} height={20} />
      </div>
      {/* CHART */}
      <CountChart boys={boys || 0} girls={girls || 0} />
      {/* BOTTOM */}
      <div className="flex justify-center gap-16">
        <div className="flex flex-col gap-1">
          <div className="w-5 h-5 bg-lamaSky rounded-full" />
          <h1 className="font-bold">{boys}</h1>
          <h2 className="text-xs text-gray-300">
            Boys ({Math.round(((boys || 0) / ((boys || 0) + (girls || 0))) * 100)}%)
          </h2>
        </div>
        <div className="flex flex-col gap-1">
          <div className="w-5 h-5 bg-lamaYellow rounded-full" />
          <h1 className="font-bold">{girls}</h1>
          <h2 className="text-xs text-gray-300">
            Girls ({Math.round(((girls || 0) / ((boys || 0) + (girls || 0))) * 100)}%)
          </h2>
        </div>
      </div>
    </div>
  );
};

export default CountChartContainer;
