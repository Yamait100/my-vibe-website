import React from 'react';
import { TrendingUp, FileText, BarChart, DollarSign } from "lucide-react";
import StatCard from "../shared/StatCard";

export default function CompanyStatsOverview({ transactions, documents }) {
  const totalTransactionVolume = transactions.reduce((sum, t) => sum + (t.annual_volume || 0), 0);
  const avgBenchmark = transactions.length > 0
    ? transactions.reduce((sum, t) => sum + (t.benchmark_percentage || 0), 0) / transactions.length
    : 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      <StatCard
        title="Transactions"
        value={transactions.length}
        icon={TrendingUp}
        color="purple"
      />
      <StatCard
        title="Related Documents"
        value={documents.length}
        icon={FileText}
        color="emerald"
      />
      <StatCard
        title="Avg. Benchmark"
        value={`${avgBenchmark.toFixed(2)}%`}
        icon={BarChart}
        color="orange"
      />
      <StatCard
        title="Total Volume"
        value={`$${(totalTransactionVolume / 1000000).toFixed(2)}M`}
        icon={DollarSign}
        color="blue"
      />
    </div>
  );
}