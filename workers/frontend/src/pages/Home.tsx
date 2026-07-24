import { useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../contexts/i18n";
import { HardwareSelector } from "../components/HardwareSelector";
import { ConfigCard } from "../components/ConfigCard";
import { Search } from "lucide-react";

interface MatchResult {
  id: number;
  platform: string;
  vendor: string;
  chipset: string;
  board_model: string;
  generation: string;
}

export function Home() {
  const { t } = useI18n();
  const [results, setResults] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (selection: Record<string, string>) => {
    setLoading(true);
    const res = await fetch("/api/configs/query", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(selection),
    });
    const data = await res.json();
    if (data.success) {
      setResults(data.data.matches || []);
    }
    setLoading(false);
  };

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-hero-gradient pointer-events-none" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 text-center relative z-10">
          <div className="animate-fade-in">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-gray-900 dark:text-white mb-4">
              {t("home.title")}
            </h1>
            <p className="text-lg text-gray-500 dark:text-gray-400 max-w-2xl mx-auto mb-8">
              {t("home.subtitle")}
            </p>
            <div className="flex items-center justify-center gap-3">
              <Link to="/browse" className="btn-primary inline-flex items-center gap-2">
                <Search size={18} />
                {t("home.browseAll")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Selector */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="glass-card rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-6">
            {t("home.selectHardware")}
          </h2>
          <HardwareSelector onSearch={handleSearch} />
        </div>

        {/* Results */}
        {loading && (
          <div className="mt-8 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-white/5 dark:bg-white/[0.02] rounded-xl animate-pulse" />
            ))}
          </div>
        )}

        {!loading && results.length > 0 && (
          <div className="mt-8 space-y-3 animate-fade-in">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Matched Configs ({results.length})
            </h3>
            {results.map((config) => (
              <ConfigCard key={config.id} config={config} />
            ))}
          </div>
        )}

        {!loading && results.length === 0 && (
          <div className="mt-8 text-center py-12 text-gray-400 dark:text-gray-500">
            <Search size={48} className="mx-auto mb-3 opacity-50" />
            <p>{t("config.noMatch")}</p>
          </div>
        )}
      </section>
    </div>
  );
}
