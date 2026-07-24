import { Link } from "react-router-dom";
import { ChevronRight, Cpu, Monitor, Volume2 } from "lucide-react";

interface ConfigCardProps {
  config: {
    id: number;
    platform: string;
    vendor: string;
    chipset: string;
    board_model: string;
    generation: string;
    config_data?: string;
  };
}

export function ConfigCard({ config }: ConfigCardProps) {
  return (
    <Link
      to={`/config/${config.id}`}
      className="block glass-card rounded-xl p-5 hover:scale-[1.01] hover:shadow-2xl transition-all duration-300 group"
    >
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 text-xs rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium">
              {config.platform}
            </span>
            <span className="px-2 py-0.5 text-xs rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium">
              {config.chipset}
            </span>
          </div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">
            {config.vendor} {config.board_model || config.chipset}
          </h3>
          <div className="flex items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
            <span className="flex items-center gap-1"><Cpu size={14} /> {config.generation?.split("(")[0]?.trim() || config.generation}</span>
          </div>
        </div>
        <ChevronRight className="text-gray-400 group-hover:text-blue-500 group-hover:translate-x-1 transition-all" size={20} />
      </div>
    </Link>
  );
}
