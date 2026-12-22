"use client";

import Link from "next/link";
import {
  Car, PencilLine, Camera, MoreHorizontal, BookOpen, CalendarDays, KeyRound, Trash2,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/admin-ui/avatar";
import { Button } from "@/components/admin-ui/button";
import { Card, CardTitle, CardDescription } from "@/components/admin-ui/card";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/admin-ui/dropdown-menu";
import type { AdminChauffeur } from "../types";
import { formatPrice } from "../utils";
import type { getStats } from "../utils";

interface ChauffeurCardProps {
  chauffeur: AdminChauffeur;
  stats: ReturnType<typeof getStats>;
  menuOpenId: string | null;
  onMenuOpenChange: (id: string | null) => void;
  onEdit: () => void;
  onChangePassword: () => void;
  onAvatarPick: () => void;
  onAssignVehicle: () => void;
  onDelete: () => void;
}

export function ChauffeurCard({
  chauffeur: c,
  stats: s,
  menuOpenId,
  onMenuOpenChange,
  onEdit,
  onChangePassword,
  onAvatarPick,
  onAssignVehicle,
  onDelete,
}: ChauffeurCardProps) {
  return (
    <DropdownMenu
      open={menuOpenId === c.id}
      onOpenChange={(open) => onMenuOpenChange(open ? c.id : null)}
    >
      <Card className="flex flex-col gap-6 p-(--surface-pad)">
        <div className="flex items-center gap-4">
          <Avatar className="size-12">
            <AvatarImage src={c.avatarUrl ?? undefined} alt={c.name} />
            <AvatarFallback className="text-sm">{c.name.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <CardTitle className="truncate">
              <Link href={`/admin/chauffeurs/${c.id}`} className="underline-offset-4 hover:underline">
                {c.name}
              </Link>
            </CardTitle>
            <CardDescription className="truncate">
              {c.vehicle
                ? [c.vehicle.year, c.vehicle.make, c.vehicle.model].filter(Boolean).join(" ")
                : "No vehicle assigned"}
            </CardDescription>
          </div>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="-mr-2 self-start text-muted-foreground"
              aria-label={`Open actions for ${c.name}`}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-3 sm:gap-x-10">
          <div>
            <dt className="text-xs text-muted-foreground">Upcoming</dt>
            <dd className="mt-1 font-display text-xl tabular-nums">{s.upcoming}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Pending</dt>
            <dd className="mt-1 font-display text-xl tabular-nums">
              {s.pending > 0
                ? <Link href={`/admin/bookings?chauffeur=${c.id}&status=pending`} className="text-warning underline-offset-4 hover:underline">{s.pending}</Link>
                : 0}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Revenue</dt>
            <dd className="mt-1 font-display text-xl tabular-nums">{formatPrice(s.revenue)}</dd>
          </div>
        </dl>
      </Card>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onClick={onEdit}>
          <PencilLine /> Edit chauffeur
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onChangePassword}>
          <KeyRound /> Change password
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onAvatarPick}>
          <Camera /> Change photo
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onAssignVehicle}>
          <Car /> {c.vehicle ? "Change vehicle" : "Assign vehicle"}
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/admin/bookings/chauffeur/${c.id}`}>
            <BookOpen /> View bookings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/admin/calendar?chauffeur=${c.id}`}>
            <CalendarDays /> View calendar
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-destructive" onClick={onDelete}>
          <Trash2 /> Delete chauffeur
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
