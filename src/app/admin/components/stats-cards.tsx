"use client";

import { Stats } from "@/components/admin-ui/page";
import { formatPrice } from "../utils";

interface DashboardStats {
  total: number;
  pending: number;
  confirmed: number;
  revenue: number;
}

export function StatsCards({ stats, loading }: { stats: DashboardStats; loading: boolean }) {
  return (
    <Stats
      loading={loading}
      items={[
        { label: "Total", value: stats.total },
        { label: "Pending", value: stats.pending, pulse: true },
        { label: "Confirmed", value: stats.confirmed },
        { label: "Booked value", value: formatPrice(stats.revenue), detail: "Excluding cancellations" },
      ]}
    />
  );
}
