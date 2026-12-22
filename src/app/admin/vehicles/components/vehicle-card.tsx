"use client";
import { PencilLine, Trash2 } from "lucide-react";
import { Button } from "@/components/admin-ui/button";
import { Status } from "@/components/admin-ui/status";
import { Card, CardTitle, CardDescription } from "@/components/admin-ui/card";
import type { Vehicle } from "../types";

export function VehicleCard({
  vehicle,
  assignedTo,
  onEdit,
  onDelete,
}: {
  vehicle: Vehicle;
  assignedTo: { name: string } | undefined;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Card className="flex flex-col gap-6 p-(--surface-pad)">
      <div className="min-w-0">
        <CardTitle className="truncate">
          {[vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ")}
        </CardTitle>
        <CardDescription className="truncate">
          {[vehicle.colour, vehicle.plate ?? "No plate"].filter(Boolean).join(", ")}
        </CardDescription>
      </div>
      <div className="mt-auto flex items-center justify-between gap-3">
        <Status tone={assignedTo ? "success" : "neutral"} className="min-w-0 text-muted-foreground">
          <span className="truncate">{assignedTo ? assignedTo.name ?? "Assigned" : "Unassigned"}</span>
        </Status>
        <div className="-mr-2 flex shrink-0 text-muted-foreground">
          <Button variant="ghost" size="icon-sm" onClick={onEdit} aria-label="Edit vehicle" title="Edit vehicle">
            <PencilLine />
          </Button>
          <Button variant="ghost" size="icon-sm" className="hover:text-destructive" onClick={onDelete} aria-label="Delete vehicle" title="Delete vehicle">
            <Trash2 />
          </Button>
        </div>
      </div>
    </Card>
  );
}
