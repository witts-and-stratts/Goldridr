"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import {
  BadgePercent,
  Ban,
  CheckCircle2,
  Copy,
  Eye,
  Loader2,
  MoreHorizontal,
  Plus,
  TicketPercent,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/admin-ui/button";
import { Page, PageHeader, Stats } from "@/components/admin-ui/page";
import { Checkbox } from "@/components/admin-ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/admin-ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/admin-ui/dropdown-menu";
import { Input } from "@/components/admin-ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/admin-ui/select";
import { DataTable, DataTableColumnHeader, facetFilter, type DataTableColumnDef, type DataTableFacet, type DataTableRow } from "@/components/admin-ui/data-table";
import type { DiscountCode } from "./types";
import { EMPTY_FORM } from "./constants";
import { formatMoney, discountStatus } from "./utils";
import { StatusBadge } from "./components/status-badge";
import { UsageDialog } from "./components/usage-dialog";

export default function DiscountsPage() {
  const queryClient = useQueryClient();

  const { data: discountCodesData, isPending: loading } = useQuery( {
    queryKey: qk.discounts(),
    queryFn: async () => {
      const response = await fetch( "/api/admin/discount-codes" );
      const data = await response.json();
      if ( !response.ok || !data.success ) throw new Error( data.error || "Failed to load discount codes" );
      return data.discountCodes as DiscountCode[];
    },
  } );

  const discountCodes = useMemo( () => discountCodesData ?? [], [ discountCodesData ] );

  const [ saving, setSaving ] = useState( false );
  const [ dialogOpen, setDialogOpen ] = useState( false );
  const [ usageCode, setUsageCode ] = useState<DiscountCode | null>( null );
  const [ form, setForm ] = useState( EMPTY_FORM );

  const summary = useMemo( () => ( {
    totalCodes: discountCodes.length,
    activeCodes: discountCodes.filter( discount => discountStatus( discount ) === "active" ).length,
    redemptions: discountCodes.reduce( ( total, discount ) => total + discount.trackedRedemptions, 0 ),
    discountValue: discountCodes.reduce( ( total, discount ) => total + discount.totalDiscountCents, 0 ),
  } ), [ discountCodes ] );

  const createDiscount = async ( event: React.FormEvent ) => {
    event.preventDefault();
    const value = Number( form.value );
    const maxRedemptions = form.maxRedemptions.trim() ? Number( form.maxRedemptions ) : null;
    const expiresAt = form.expiresAt.trim() ? new Date( form.expiresAt ).toISOString() : null;
    if (
      !form.code.trim()
      || !form.label.trim()
      || !Number.isFinite( value )
      || value <= 0
      || ( form.kind === "percent" && value > 100 )
      || ( maxRedemptions !== null && ( !Number.isInteger( maxRedemptions ) || maxRedemptions <= 0 ) )
    ) {
      toast.error( "Enter valid discount code details" );
      return;
    }

    setSaving( true );
    try {
      const response = await fetch( "/api/admin/discount-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify( {
          code: form.code,
          label: form.label,
          kind: form.kind,
          value: form.kind === "fixed" ? Math.round( value * 100 ) : Math.round( value ),
          active: form.active,
          maxRedemptions,
          expiresAt,
        } ),
      } );
      const data = await response.json();
      if ( !response.ok || !data.success ) throw new Error( data.error || "Failed to create discount code" );
      toast.success( `Discount code ${ data.discountCode.code } created` );
      setForm( EMPTY_FORM );
      setDialogOpen( false );
      queryClient.invalidateQueries( { queryKey: qk.discounts() } );
    } catch ( error ) {
      toast.error( error instanceof Error ? error.message : "Failed to create discount code" );
    } finally {
      setSaving( false );
    }
  };

  const toggleDiscount = async ( discount: DiscountCode ) => {
    const response = await fetch( "/api/admin/discount-codes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify( { id: discount.id, active: !discount.active } ),
    } );
    const data = await response.json();
    if ( !response.ok || !data.success ) {
      toast.error( data.error || "Failed to update discount code" );
      return;
    }
    toast.success( discount.active ? "Discount code disabled" : "Discount code enabled" );
    queryClient.invalidateQueries( { queryKey: qk.discounts() } );
  };

  const copyCode = ( code: string ) => navigator.clipboard.writeText( code ).then(
    () => toast.success( "Code copied" ),
    () => toast.error( "Couldn't copy to clipboard" ),
  );

  const columns: DataTableColumnDef<DiscountCode>[] = [
    {
      id: "code",
      accessorFn: discount => discount.code,
      header: ( { column } ) => <DataTableColumnHeader column={column} title="Code" />,
      cell: ( { row } ) => (
        <div>
          <p className="font-medium">{row.original.code}</p>
          <p className="text-xs text-muted-foreground">{row.original.label}</p>
        </div>
      ),
    },
    {
      id: "kind",
      accessorFn: discount => discount.kind,
      header: ( { column } ) => <DataTableColumnHeader column={column} title="Discount" />,
      filterFn: facetFilter,
      sortFn: ( a: DataTableRow<DiscountCode>, b: DataTableRow<DiscountCode> ) => a.original.kind === b.original.kind ? a.original.value - b.original.value : a.original.kind.localeCompare( b.original.kind ),
      cell: ( { row } ) => row.original.kind === "percent" ? `${ row.original.value }%` : formatMoney( row.original.value ),
    },
    {
      id: "status",
      accessorFn: discount => discountStatus( discount ),
      header: "Status",
      enableSorting: false,
      filterFn: facetFilter,
      cell: ( { row } ) => <StatusBadge discount={row.original} />,
    },
    {
      id: "usage",
      accessorFn: discount => discount.trackedRedemptions,
      header: ( { column } ) => <DataTableColumnHeader column={column} title="Usage" />,
      cell: ( { row } ) => {
        const discount = row.original;
        return <>
          <span className="tabular-nums">
            {discount.trackedRedemptions}
            {discount.maxRedemptions !== null ? ` / ${ discount.maxRedemptions }` : ""}
          </span>
          {discount.redemptions !== discount.trackedRedemptions && (
            <p className="text-xs text-muted-foreground">{discount.redemptions} claimed</p>
          )}
        </>;
      },
    },
    {
      id: "discounted",
      accessorFn: discount => discount.totalDiscountCents,
      header: ( { column } ) => <DataTableColumnHeader column={column} title="Discounted" />,
      meta: { align: "right", className: "tabular-nums" },
      cell: ( { row } ) => formatMoney( row.original.totalDiscountCents ),
    },
    {
      id: "revenue",
      accessorFn: discount => discount.totalRevenueCents,
      header: ( { column } ) => <DataTableColumnHeader column={column} title="Revenue" />,
      meta: { align: "right", className: "tabular-nums" },
      cell: ( { row } ) => formatMoney( row.original.totalRevenueCents ),
    },
    {
      id: "expires",
      accessorFn: discount => discount.expiresAt ? new Date( discount.expiresAt ).getTime() : Number.MAX_SAFE_INTEGER,
      header: ( { column } ) => <DataTableColumnHeader column={column} title="Expires" />,
      meta: { cellClassName: "text-sm text-muted-foreground" },
      cell: ( { row } ) => row.original.expiresAt
        ? new Date( row.original.expiresAt ).toLocaleDateString( "en-US", { month: "short", day: "numeric", year: "numeric" } )
        : "Never",
    },
    {
      id: "actions",
      enableSorting: false,
      header: () => <span className="sr-only">Actions</span>,
      cell: ( { row } ) => {
        const discount = row.original;
        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Actions for ${ discount.code }`}>
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onClick={ () => setUsageCode( discount ) }><Eye className="size-4" />View usage</DropdownMenuItem>
                <DropdownMenuItem onClick={ () => void copyCode( discount.code ) }><Copy className="size-4" />Copy code</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={ () => toggleDiscount( discount ) } className={discount.active ? "text-destructive" : "text-success"}>
                  {discount.active ? <Ban className="size-4" /> : <CheckCircle2 className="size-4" />}
                  {discount.active ? "Disable code" : "Enable code"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];

  const facets: DataTableFacet[] = [
    {
      columnId: "status",
      title: "Status",
      options: [
        { label: "Active", value: "active" },
        { label: "Disabled", value: "disabled" },
        { label: "Expired", value: "expired" },
        { label: "Limit reached", value: "exhausted" },
      ],
    },
    {
      columnId: "kind",
      title: "Type",
      options: [
        { label: "Percentage", value: "percent" },
        { label: "Fixed amount", value: "fixed" },
      ],
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Discounts"
        description="Create promotional codes, control availability, and review the bookings that used them."
        actions={
          <Button onClick={ () => setDialogOpen( true ) }>
            <Plus />
            New discount
          </Button>
        }
      />

      <Stats
        loading={loading}
        items={[
          { label: "Active codes", value: summary.activeCodes },
          { label: "All codes", value: summary.totalCodes },
          { label: "Redemptions", value: summary.redemptions },
          { label: "Discounts granted", value: formatMoney( summary.discountValue ) },
        ]}
      />

      <DataTable
        columns={columns}
        data={discountCodes}
        loading={loading}
        getRowId={discount => String( discount.id )}
        onRowClick={setUsageCode}
        searchText={discount => `${ discount.code } ${ discount.label }`}
        searchPlaceholder="Search code or campaign"
        facets={facets}
        noun="codes"
        emptyIcon={<TicketPercent />}
        emptyTitle="No discount codes yet"
        emptyDescription="Create a code to offer riders a promotion."
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <form onSubmit={createDiscount}>
            <DialogHeader>
              <DialogTitle>Create discount code</DialogTitle>
              <DialogDescription>Set the discount, availability, redemption limit, and optional expiration.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-5 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">Code</span>
                <Input value={form.code} onChange={event => setForm( current => ( { ...current, code: event.target.value } ) )} placeholder="SAVE10" />
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">Campaign name</span>
                <Input value={form.label} onChange={event => setForm( current => ( { ...current, label: event.target.value } ) )} placeholder="Summer campaign" />
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">Discount type</span>
                <Select value={form.kind} onValueChange={value => setForm( current => ( { ...current, kind: value as "percent" | "fixed" } ) )}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">Percentage</SelectItem>
                    <SelectItem value="fixed">Fixed amount</SelectItem>
                  </SelectContent>
                </Select>
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">{form.kind === "percent" ? "Percent off" : "Dollars off"}</span>
                <Input type="number" min={0} step={form.kind === "percent" ? 1 : 0.01} value={form.value} onChange={event => setForm( current => ( { ...current, value: event.target.value } ) )} />
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">Redemption limit</span>
                <Input type="number" min={1} step={1} value={form.maxRedemptions} onChange={event => setForm( current => ( { ...current, maxRedemptions: event.target.value } ) )} placeholder="Unlimited" />
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">Expires at</span>
                <Input type="datetime-local" value={form.expiresAt} onChange={event => setForm( current => ( { ...current, expiresAt: event.target.value } ) )} />
              </label>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <Checkbox checked={form.active} onCheckedChange={checked => setForm( current => ( { ...current, active: checked === true } ) )} />
                Make this code active immediately
              </label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={ () => setDialogOpen( false ) }>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : <BadgePercent className="size-4" />}
                Create code
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <UsageDialog usageCode={usageCode} onClose={() => setUsageCode( null )} />
    </Page>
  );
}
