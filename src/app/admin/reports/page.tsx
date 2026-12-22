import { redirect } from "next/navigation";
import { getSession, isAdmin } from "@/lib/auth";
import { ReportsDashboard } from "./reports-dashboard";

export const instant = false;

export default async function ReportsPage() {
  const session = await getSession();
  if (!isAdmin(session)) redirect("/admin");
  return <ReportsDashboard />;
}
