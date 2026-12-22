"use client";

import { RoundTripBadge } from "@/components/booking/RoundTripBadge";
import { ridePrice } from "@/lib/ride-price";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { flexRender, type ColumnFiltersState, type PaginationState, type SortingState } from "@tanstack/react-table";
import {
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useLegacyTable as useReactTable,
  type LegacyColumnDef as ColumnDef,
} from "@tanstack/react-table/legacy";
import { toast } from "sonner";
import { qk } from "@/lib/query-keys";
import {
  Search, ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, Clock, Navigation, Plane, UserX, AtSign, Copy, Eye, Mail, RotateCcw,
  Loader2, RefreshCw, ChevronLeft, ChevronRight, KeyRound, X,
  MoreHorizontal, CheckCircle2, XCircle, Trash2, Plus, FileText, Send,
} from "lucide-react";
import { MessageComposer } from "@/components/notifications/MessageComposer";
import { Avatar, AvatarFallback } from "@/components/admin-ui/avatar";
import { ConfirmDialog } from "@/components/admin-ui/confirm-dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DateRangePicker, type DateRangeValue } from "@/components/admin-ui/date-range-picker";
import { cn } from "@/lib/utils";
import { fieldSize, fieldSurface } from "@/components/ui/recipes";
import { Button } from "@/components/admin-ui/button";
import { EmptyState, Page, PageHeader, Toolbar } from "@/components/admin-ui/page";
import { Input } from "@/components/admin-ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin-ui/table";
import { Skeleton } from "@/components/admin-ui/skeleton";
import { DataTableColumnHeader, FacetedFilter, facetFilter, type DataTableFacet } from "@/components/admin-ui/data-table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/admin-ui/select";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/admin-ui/dropdown-menu";
import { BookingDetailDialog } from "@/components/booking/BookingDetailDialog";
import { useAdmin } from "../context";
import type { Booking } from "./types";
import { formatPrice, } from "./utils";
import { StatusBadge } from "./components/status-badge";
import { AdminBookingOverlay } from "@/components/booking/AdminBookingOverlay";
import { formatBookingStatus } from "@/lib/booking-status-label";

const AVATAR_COLORS = [
  "bg-blue-500/20 text-blue-400",
  "bg-purple-500/20 text-purple-400",
  "bg-green-500/20 text-success",
  "bg-orange-500/20 text-orange-400",
  "bg-pink-500/20 text-pink-400",
  "bg-teal-500/20 text-teal-400",
  "bg-indigo-500/20 text-indigo-400",
  "bg-rose-500/20 text-rose-400",
];

function initialsFor(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function avatarColorFor(name: string) {
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) & 0xffffffff;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function ColumnHeader({
  label,
  sorted,
  onToggleSort,
  hideLabel = false,
}: {
  label: string;
  sorted: false | "asc" | "desc";
  onToggleSort?: (event: unknown) => void;
  hideLabel?: boolean;
}) {
  const SortIcon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown;
  return (
    <button
      type="button"
      onClick={onToggleSort}
      aria-label={`Sort by ${label.toLowerCase()}`}
      title={`Sort by ${label.toLowerCase()}`}
      className="group inline-flex items-center gap-1 rounded-md hover:text-foreground"
    >
      {!hideLabel && <span>{label}</span>}
      <SortIcon
        className={cn(
          "size-4 shrink-0 transition-colors",
          sorted ? "text-foreground" : "text-muted-foreground/60 group-hover:text-foreground"
        )}
      />
    </button>
  );
}

const STATUS_GROUPS: Record<string, string> = {
  payment_review: "pending",
  accepted: "confirmed",
  rejected: "cancelled",
};
const statusGroup = (status: string) => STATUS_GROUPS[status] ?? status;

const STATUS_FACET: DataTableFacet = {
  columnId: "status",
  title: "Status",
  options: [
    { value: "pending_payment", label: "Pending payment" },
    { value: "pending", label: "Pending" },
    { value: "confirmed", label: "Confirmed" },
    { value: "completed", label: "Completed" },
    { value: "payment_expired", label: "Payment expired" },
    { value: "cancelled", label: "Cancelled" },
  ],
};

const SERVICE_FACET: DataTableFacet = {
  columnId: "service",
  title: "Type",
  options: [
    { value: "airport", label: "Airport", icon: Plane },
    { value: "city", label: "Around Town", icon: Navigation },
    { value: "hourly", label: "Hourly", icon: Clock },
  ],
};

const PAGE_SIZES = [10, 20, 50, 100];

export default function BookingsPage() {
  const router = useRouter();
  const params = useParams<{ chauffeurId?: string }>();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const {
    chauffeurs,
    currentRole,
    selectedChauffeurId,
    setSelectedChauffeurId,
  } = useAdmin();

  const { data: bookingsData, isPending: bookingsPending } = useQuery( {
    queryKey: qk.bookings(),
    queryFn: async () => {
      const res = await fetch( "/api/admin/bookings" );
      const data = await res.json();
      if ( !data.success ) throw new Error( data.error );
      return data.bookings as Booking[];
    },
  } );

  const bookings = bookingsData ?? [];
  const loading = bookingsPending;

  const [search, setSearch] = useState("");
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(() => {
    const filters: ColumnFiltersState = [];
    const chauffeurParam = params.chauffeurId ?? searchParams.get("chauffeur") ?? selectedChauffeurId;
    if (chauffeurParam) filters.push({ id: "chauffeur", value: [chauffeurParam] });
    const statusParam = searchParams.get("status");
    if (statusParam && ["pending", "confirmed", "cancelled"].includes(statusParam)) filters.push({ id: "status", value: [statusParam] });
    return filters;
  });
  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const firstPage = () => setPagination((current) => (current.pageIndex === 0 ? current : { ...current, pageIndex: 0 }));
  const [dateRange, setDateRange] = useState<DateRangeValue>({});
  const [selected, setSelected] = useState<Booking | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [newBookingOpen, setNewBookingOpen] = useState(false);
  const [messageTarget, setMessageTarget] = useState<Booking | null>(null);
  const [messageOpen, setMessageOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [resendTarget, setResendTarget] = useState<Booking | null>(null);
  const [isScrolledX, setIsScrolledX] = useState(false);
  const [tableOverflowing, setTableOverflowing] = useState(false);
  const tableWrapRef = useRef<HTMLDivElement>(null);

  const columnFilterValue = (id: string) => columnFilters.find((filter) => filter.id === id)?.value;
  const setColumnFilter = (id: string, value: unknown) => {
    setColumnFilters((current) => {
      const rest = current.filter((filter) => filter.id !== id);
      const empty =
        value === undefined ||
        value === null ||
        value === "" ||
        (Array.isArray(value) && value.length === 0) ||
        (typeof value === "object" && !Array.isArray(value) && Object.values(value as Record<string, unknown>).every((entry) => entry === undefined || entry === ""));
      return empty ? rest : [...rest, { id, value }];
    });
  };

  const chauffeurFilters = (columnFilterValue("chauffeur") as string[] | undefined) ?? [];
  const chauffeurKey = chauffeurFilters.join(",");

  const chauffeurParam = currentRole.type === "admin" ? params.chauffeurId ?? searchParams.get("chauffeur") : null;
  const [appliedChauffeurParam, setAppliedChauffeurParam] = useState(chauffeurParam);
  if (chauffeurParam && chauffeurParam !== appliedChauffeurParam) {
    setAppliedChauffeurParam(chauffeurParam);
    setColumnFilters((current) => [...current.filter((filter) => filter.id !== "chauffeur"), { id: "chauffeur", value: [chauffeurParam] }]);
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  }

  // ?ref=GR-XXXX (from Scan, Discounts) opens that booking once the list has loaded.
  const refParam = searchParams.get("ref")?.trim().toUpperCase() || null;
  const [openedRef, setOpenedRef] = useState<string | null>(null);
  if (refParam && openedRef !== refParam && bookingsData) {
    const match = bookingsData.find((booking) => booking.reference.toUpperCase() === refParam);
    if (match) {
      setOpenedRef(refParam);
      setSelected(match);
      setDetailOpen(true);
    }
  }

  useEffect(() => {
    const ids = chauffeurKey ? chauffeurKey.split(",") : [];
    setSelectedChauffeurId(ids.length === 1 ? ids[0] : null);
  }, [chauffeurKey, setSelectedChauffeurId]);

  useEffect(() => {
    const node = tableWrapRef.current;
    if (!node) return;
    const check = () => setTableOverflowing(node.scrollWidth > node.clientWidth + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(node);
    if (node.firstElementChild) observer.observe(node.firstElementChild);
    window.addEventListener("resize", check);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", check);
    };
  }, [loading]);

  const updateChauffeurFilters = (next: string[]) => setColumnFilter("chauffeur", next);

  const handleUpdateStatus = async (reference: string, newStatus: string) => {
    const promise = fetch("/api/admin/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference, status: newStatus }),
    }).then(async (res) => {
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      queryClient.invalidateQueries( { queryKey: qk.bookings() } );
      if (selected?.reference === reference) setSelected((p) => p ? { ...p, status: newStatus } : null);
      return data;
    });
    toast.promise(promise, {
      loading: "Updating…",
      success: `Booking ${reference} → ${formatBookingStatus( newStatus )}`,
      error: (e) => e.message,
    });
    return promise;
  };

  const requestDelete = (reference: string) => {
    setPendingDelete(reference);
    return false;
  };

  const confirmResend = async () => {
    if (!resendTarget) return;
    const reference = resendTarget.roundTrip?.bookingReference || resendTarget.reference;
    const res = await fetch(`/api/admin/bookings/${encodeURIComponent(reference)}/resend-email`, { method: "POST" });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || "Failed to resend email");
    toast.success(`Email resent to ${data.recipient}`, data.kind === "booking_received" ? { description: "It includes a new payment link; the previous one no longer works." } : undefined);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const reference = pendingDelete;
    const res = await fetch(`/api/admin/bookings?reference=${encodeURIComponent(reference)}`, { method: "DELETE" });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || "Failed to delete booking");
    queryClient.invalidateQueries( { queryKey: qk.bookings() } );
    setDetailOpen(false);
    setSelected(null);
    toast.success("Booking deleted");
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Unable to copy ${label.toLowerCase()}`);
    }
  };


  // Filter bookings
  const showUnassignedOnly = currentRole.type === "admin" && searchParams.get("assignment") === "unassigned";
  const active = bookings.filter((b) =>
    currentRole.type === "chauffeur"
      ? b.chauffeurId === currentRole.id
      : showUnassignedOnly
      ? !b.chauffeurId
      : true
  );

  const filtered = active.filter((b) => {
    const q = search.toLowerCase();
    const matchSearch = !q || b.reference.toLowerCase().includes(q) ||
      b.name.toLowerCase().includes(q) || b.email.toLowerCase().includes(q) ||
      (b.phone || "").includes(q);

    const matchDate =
      (!dateRange.from || b.date >= dateRange.from) &&
      (!dateRange.to || b.date <= dateRange.to);

    return matchSearch && matchDate;
  });

  const columns: ColumnDef<Booking>[] = [
    {
      id: "passenger",
      accessorFn: (row) => row.name,
      filterFn: (row, columnId, filterValue) =>
        !filterValue || String(row.getValue(columnId)).toLowerCase().includes(String(filterValue).toLowerCase()),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Passenger" />
      ),
      cell: ({ row }) => {
        const booking = row.original;
        return <p className="max-w-52 truncate font-medium" title={booking.name}>{booking.name}</p>;
      },
    },
    {
      id: "service",
      accessorFn: (row) => row.tripType.toLowerCase(),
      filterFn: facetFilter,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Service" />
      ),
      cell: ({ row }) => {
        const booking = row.original;
        return (
          <span className="inline-flex items-center gap-2.5 capitalize">
            <span className="inline-flex items-center gap-1.5">
              {booking.tripType === "airport" ? <Plane className="size-3.5" /> : booking.tripType === "hourly" ? <Clock className="size-3.5" /> : <Navigation className="size-3.5" />}
              {booking.tripType}
            </span>
            {booking.roundTrip && <RoundTripBadge leg={booking.roundTrip.leg} />}
          </span>
        );
      },
    },
    {
      id: "from",
      accessorFn: (row) => row.tripDetails?.pickupLocation || row.tripDetails?.pickup || "—",
      enableColumnFilter: false,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="From" />
      ),
      cell: ({ getValue }) => {
        const pickup = getValue() as string;
        return <p className="max-w-44 truncate text-muted-foreground/70" title={pickup}>{pickup}</p>;
      },
    },
    {
      id: "pickupTime",
      accessorFn: (row) => `${row.date} ${row.time}`,
      enableColumnFilter: false,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Pick-up time" />
      ),
      cell: ({ row }) => {
        const booking = row.original;
        return (
          <>
            {new Date(booking.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
            <span className="ml-2 text-muted-foreground/75 tabular-nums">{booking.time}</span>
          </>
        );
      },
    },
    {
      id: "chauffeur",
      accessorFn: (row) => row.chauffeurId ?? null,
      sortFn: (rowA, rowB) => {
        const nameA = chauffeurs.find((chauffeur) => chauffeur.id === rowA.original.chauffeurId)?.name ?? "Unassigned";
        const nameB = chauffeurs.find((chauffeur) => chauffeur.id === rowB.original.chauffeurId)?.name ?? "Unassigned";
        return nameA.localeCompare(nameB);
      },
      filterFn: (row, columnId, filterValue) => {
        const ids = (filterValue as string[] | undefined) ?? [];
        if (ids.length === 0) return true;
        const id = row.getValue(columnId) as string | null;
        return id != null && ids.includes(id);
      },
      header: ({ column }) => (
        <ColumnHeader label="Chauffeur" hideLabel sorted={column.getIsSorted()} onToggleSort={column.getToggleSortingHandler()} />
      ),
      cell: ({ row }) => {
        const booking = row.original;
        const assignedChauffeur = chauffeurs.find((chauffeur) => chauffeur.id === booking.chauffeurId);
        return (
          <Tooltip>
            <TooltipTrigger
              render={
                <span
                  tabIndex={0}
                  aria-label={assignedChauffeur?.name ?? "Unassigned"}
                  className={cn(
                    "inline-flex cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring/45",
                    !assignedChauffeur && "text-muted-foreground"
                  )}
                >
                  {assignedChauffeur ? (
                    <Avatar className="size-7">
                      <AvatarFallback className={cn("text-[10px]", avatarColorFor(assignedChauffeur.name))}>{initialsFor(assignedChauffeur.name)}</AvatarFallback>
                    </Avatar>
                  ) : (
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-dashed border-muted-foreground/35">
                      <UserX className="size-3.5" />
                    </span>
                  )}
                </span>
              }
            />
            <TooltipContent side="top">{assignedChauffeur?.name ?? "Unassigned"}</TooltipContent>
          </Tooltip>
        );
      },
    },
    {
      id: "value",
      accessorFn: (row) => ridePrice(row),
      enableColumnFilter: false,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Value" />
      ),
      cell: ({ getValue }) => <span className="tabular-nums">{formatPrice(getValue() as number)}</span>,
    },
    {
      id: "status",
      accessorFn: (row) => statusGroup(row.status),
      filterFn: facetFilter,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: "actions",
      enableColumnFilter: false,
      enableSorting: false,
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        const booking = row.original;
        const hasStatusActions =
          booking.status === "pending" ||
          booking.status === "confirmed" ||
          booking.status === "accepted" ||
          booking.status === "cancelled" ||
          booking.status === "rejected";
        return (
          <div onClick={(event) => event.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Actions for ${booking.reference}`}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => { setSelected(booking); setDetailOpen(true); }}>
                  <Eye className="size-4" /> View details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => { setMessageTarget(booking); setMessageOpen(true); }}>
                  <Mail className="size-4" /> Message passenger
                </DropdownMenuItem>
                {currentRole.type === "admin" && booking.email ? (
                  <DropdownMenuItem onClick={() => setResendTarget(booking)}>
                    <Send className="size-4" /> Resend email…
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem onClick={() => router.push(`/api/admin/invoices/${encodeURIComponent(booking.reference)}/pdf`)}>
                  <FileText className="size-4" /> Download invoice
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void copyText(booking.reference, "Booking reference")}>
                  <Copy className="size-4" /> Copy reference
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void copyText(booking.email, "Email")}>
                  <AtSign className="size-4" /> Copy email
                </DropdownMenuItem>
                {booking.pin ? (
                  <DropdownMenuItem onClick={() => void copyText(booking.pin!, "Pickup PIN")}>
                    <KeyRound className="size-4" /> Copy pickup PIN
                  </DropdownMenuItem>
                ) : null}
                {currentRole.type === "admin" && hasStatusActions && (
                  <>
                    <DropdownMenuSeparator />
                    {booking.status === "pending" && (
                      <>
                        <DropdownMenuItem onClick={() => handleUpdateStatus(booking.reference, "confirmed")} className="text-success">
                          <CheckCircle2 className="size-4" /> Confirm
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleUpdateStatus(booking.reference, "rejected")} className="text-destructive">
                          <XCircle className="size-4" /> Reject
                        </DropdownMenuItem>
                      </>
                    )}
                    {(booking.status === "confirmed" || booking.status === "accepted") && (
                      <DropdownMenuItem onClick={() => handleUpdateStatus(booking.reference, "cancelled")} className="text-destructive">
                        <XCircle className="size-4" /> Cancel booking
                      </DropdownMenuItem>
                    )}
                    {(booking.status === "cancelled" || booking.status === "rejected") && (
                      <DropdownMenuItem onClick={() => handleUpdateStatus(booking.reference, "confirmed")} className="text-success">
                        <RotateCcw className="size-4" /> Restore booking
                      </DropdownMenuItem>
                    )}
                  </>
                )}
                {currentRole.type === "admin" && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => requestDelete(booking.reference)} className="text-destructive">
                      <Trash2 className="size-4" /> Delete
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];

  const table = useReactTable({
    data: filtered,
    columns,
    state: { columnFilters, sorting, pagination },
    onColumnFiltersChange: (updater) => { setColumnFilters(updater); firstPage(); },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    getRowId: (row) => `${row.reference}-${row.date}-${row.time}-${row.tripType}`,
    autoResetPageIndex: false,
  });

  const rows = table.getRowModel().rows;
  const filteredCount = table.getFilteredRowModel().rows.length;
  const pageCount = table.getPageCount();
  if (pagination.pageIndex > 0 && pagination.pageIndex >= pageCount) setPagination((current) => ({ ...current, pageIndex: Math.max(0, pageCount - 1) }));
  const firstRow = filteredCount === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const lastRow = Math.min(filteredCount, (pagination.pageIndex + 1) * pagination.pageSize);
  const filtersActive = search.trim().length > 0 || columnFilters.length > 0 || Boolean(dateRange.from || dateRange.to);
  const resetFilters = () => {
    setSearch("");
    setColumnFilters([]);
    setDateRange({});
    firstPage();
  };

  return (
    <Page>

      <PageHeader
        title="Bookings"
        description={`${active.length} total reservations`}
        actions={<>
          <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label="Refresh" title="Refresh" onClick={() => {
            queryClient.invalidateQueries( { queryKey: qk.bookings() } );
          }} disabled={loading}>
            {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          </Button>
          {currentRole.type === "admin" && (
            <Button onClick={() => setNewBookingOpen(true)}>
              <Plus />
              New booking
            </Button>
          )}
        </>}
      />

      <Toolbar>
            <div className="relative min-w-60 flex-1">
              <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search name, reference or email" value={search} onChange={(e) => { setSearch(e.target.value); firstPage(); }} className="pl-10" aria-label="Search bookings" />
            </div>
              {currentRole.type === "admin" && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className={cn(fieldSurface, fieldSize, "flex w-44 items-center justify-between gap-2 text-left")}
                      aria-label="Filter by chauffeur"
                    >
                      <span className="truncate">
                        {chauffeurFilters.length === 0
                          ? "All chauffeurs"
                          : chauffeurFilters.length === 1
                          ? chauffeurs.find((chauffeur) => chauffeur.id === chauffeurFilters[0])?.name ?? "1 chauffeur"
                          : `${chauffeurFilters.length} chauffeurs`}
                      </span>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="max-h-80 w-56 overflow-y-auto">
                    <DropdownMenuCheckboxItem
                      checked={chauffeurFilters.length === 0}
                      onCheckedChange={() => updateChauffeurFilters([])}
                      onSelect={(event) => event.preventDefault()}
                    >
                      All chauffeurs
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuSeparator />
                    {chauffeurs.map((chauffeur) => (
                      <DropdownMenuCheckboxItem
                        key={chauffeur.id}
                        checked={chauffeurFilters.includes(chauffeur.id)}
                        onCheckedChange={(checked) =>
                          updateChauffeurFilters(
                            checked
                              ? Array.from(new Set([...chauffeurFilters, chauffeur.id]))
                              : chauffeurFilters.filter((id) => id !== chauffeur.id)
                          )
                        }
                        onSelect={(event) => event.preventDefault()}
                      >
                        {chauffeur.name}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              {[STATUS_FACET, SERVICE_FACET].map((facet) => {
                const column = table.getColumn(facet.columnId);
                return column ? <FacetedFilter key={facet.columnId} column={column} facet={facet} /> : null;
              })}
                <DateRangePicker value={dateRange} onChange={(value) => { setDateRange(value); firstPage(); }} />
                {filtersActive && (
                  <Button variant="ghost" className="text-muted-foreground" onClick={resetFilters}>
                    <X /> Reset
                  </Button>
                )}
      </Toolbar>

        <Table
          className={cn(
            "bookings-table",
            isScrolledX && "bookings-table-scrolled-x",
            tableOverflowing && "bookings-table-overflowing"
          )}
          containerClassName="bookings-table-wrap"
          containerProps={{
            ref: tableWrapRef,
            onScroll: (event) => {
              const next = event.currentTarget.scrollLeft > 1;
              setIsScrolledX((current) => (current === next ? current : next));
            },
          }}
        >
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} className={header.column.id === "actions" ? "w-12" : undefined}>
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 8 }).map((_, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length}>
                  <EmptyState icon={<Search />} title={filtersActive ? "No bookings match your filters" : "No bookings yet"}>
                    {filtersActive ? "Try a different search or clear a filter." : undefined}
                  </EmptyState>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow
                  key={row.id}
                  className="cursor-pointer"
                  onClick={() => { setSelected(row.original); setDetailOpen(true); }}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className={cell.column.id === "actions" ? "w-12" : undefined}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {!loading && filteredCount > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <p className="tabular-nums">
              {pageCount > 1 ? `${firstRow}–${lastRow} of ${filteredCount}` : filteredCount}
              {filteredCount !== active.length ? ` (filtered from ${active.length})` : ""} booking{filteredCount !== 1 ? "s" : ""}
            </p>
            {filteredCount > PAGE_SIZES[0] && (
              <div className="flex items-center gap-2">
                <span>Rows</span>
                <Select value={String(pagination.pageSize)} onValueChange={(value) => setPagination({ pageIndex: 0, pageSize: Number(value) })}>
                  <SelectTrigger className="h-(--control-h-sm) w-20 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PAGE_SIZES.map((size) => <SelectItem key={size} value={String(size)}>{size}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button variant="ghost" size="icon-sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} aria-label="Previous page"><ChevronLeft /></Button>
                <span className="tabular-nums">{pagination.pageIndex + 1} / {Math.max(1, pageCount)}</span>
                <Button variant="ghost" size="icon-sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} aria-label="Next page"><ChevronRight /></Button>
              </div>
            )}
          </div>
        )}

      <MessageComposer
        open={messageOpen}
        onOpenChange={setMessageOpen}
        initialRiderReference={messageTarget?.reference}
        initialRiderEmail={messageTarget?.email}
        initialRiderName={messageTarget?.name}
      />

      {/* ── Booking detail dialog ── */}
      <BookingDetailDialog
        booking={selected}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        chauffeurs={chauffeurs}
        role={currentRole.type === "admin" ? "admin" : "chauffeur"}
        onStatusChange={handleUpdateStatus}
        onDelete={requestDelete}
        onChauffeurChange={async (reference, chauffeurId) => {
          try {
            const res = await fetch("/api/admin/bookings", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ reference, chauffeurId }),
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);
            toast.success("Chauffeur updated");
            queryClient.invalidateQueries( { queryKey: qk.bookings() } );
            setSelected((p) => p ? { ...p, chauffeurId } : null);
            return true;
          } catch (err) {
            toast.error("Failed", { description: err instanceof Error ? err.message : "Unknown error" });
            return false;
          }
        }}
      />

      <ConfirmDialog
        open={resendTarget !== null}
        onOpenChange={(open) => { if (!open) setResendTarget(null); }}
        tone="default"
        title="Resend booking email?"
        description={resendTarget ? (resendTarget.status === "pending_payment" ? <>
          Send the <span className="text-foreground">Booking request received</span> email again to <span className="text-foreground">{resendTarget.email}</span>. It includes a new payment link, so the link in the earlier email will stop working.
        </> : <>
          Send the current <span className="text-foreground">booking status</span> email again to <span className="text-foreground">{resendTarget.email}</span>.
        </>) : null}
        confirmLabel="Resend email"
        pendingLabel="Sending…"
        onConfirm={confirmResend}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => { if (!open) setPendingDelete(null); }}
        title="Delete booking?"
        description={<>
          Delete booking <span className="font-mono text-foreground">{pendingDelete}</span>? This removes the booking record and cannot be undone.
        </>}
        confirmLabel="Delete booking"
        pendingLabel="Deleting…"
        onConfirm={confirmDelete}
      />

      <AdminBookingOverlay
        isOpen={newBookingOpen}
        onClose={() => setNewBookingOpen(false)}
        onSuccess={() => {
          setNewBookingOpen(false);
          queryClient.invalidateQueries( { queryKey: qk.bookings() } );
        }}
      />

    </Page>
  );
}
