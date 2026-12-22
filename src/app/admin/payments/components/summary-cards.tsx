"use client";

import { Stats } from "@/components/admin-ui/page";
import { formatMoney } from "../utils";

interface SummaryCardsProps {
  summary: { paid: number; pending: number; refunded: number };
}

export function SummaryCards({ summary }: SummaryCardsProps) {
  return (
    <Stats
      items={[
        { label: "Collected", value: formatMoney(summary.paid) },
        { label: "Pending", value: formatMoney(summary.pending) },
        { label: "Refunded", value: formatMoney(summary.refunded) },
      ]}
    />
  );
}
