"use client";

import * as React from "react";
import { flexRender, type ColumnFiltersState, type PaginationState, type RowData, type SortingState } from "@tanstack/react-table";
import {
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useLegacyTable,
  type LegacyColumn,
  type LegacyColumnDef,
  type LegacyRow,
} from "@tanstack/react-table/legacy";
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronLeft, ChevronRight, ListFilter, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { fieldSize, fieldSurface } from "@/components/ui/recipes";
import { Button } from "./button";
import { Input } from "./input";
import { EmptyState, Toolbar } from "./page";
import { Skeleton } from "./skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./table";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "./dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

export type DataTableColumnDef<T extends RowData> = LegacyColumnDef<T>;
export type DataTableRow<T extends RowData> = LegacyRow<T>;

/** Per-column layout hints, set through `meta` on a column definition. */
export interface DataTableColumnMeta {
  className?: string;
  headerClassName?: string;
  /** Body-cell-only classes (text styling that shouldn't reach the header). */
  cellClassName?: string;
  align?: "left" | "right";
}

export interface DataTableFacetOption {
  label: string;
  value: string;
  icon?: React.ComponentType<{ className?: string }>;
}

export interface DataTableFacet {
  columnId: string;
  title: string;
  options: DataTableFacetOption[];
}

/** Filter function for columns driven by a faceted (multi-select) toolbar filter. */
export function facetFilter<T extends RowData>( row: LegacyRow<T>, columnId: string, value: unknown ) {
  if ( !Array.isArray( value ) || value.length === 0 ) return true;
  return value.includes( String( row.getValue( columnId ) ) );
}

function metaOf<T extends RowData>( column: LegacyColumn<T> ): DataTableColumnMeta {
  return ( column.columnDef.meta as DataTableColumnMeta | undefined ) ?? {};
}

export function DataTableColumnHeader<T extends RowData>( { column, title, className }: { column: LegacyColumn<T>; title: string; className?: string } ) {
  const align = metaOf( column ).align;
  if ( !column.getCanSort() ) return <span className={cn( align === "right" && "block text-right", className )}>{title}</span>;
  const sorted = column.getIsSorted();
  const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown;
  return (
    <button
      type="button"
      onClick={column.getToggleSortingHandler()}
      className={cn( "-mx-1 inline-flex items-center gap-1 rounded px-1 transition-colors hover:text-foreground", sorted && "text-foreground", align === "right" && "ml-auto flex flex-row-reverse", className )}
      aria-label={`Sort by ${ title }`}
    >
      {title}
      <Icon className={cn( "size-3.5", !sorted && "opacity-50" )} />
    </button>
  );
}

export function FacetedFilter<T extends RowData>( { column, facet }: { column: LegacyColumn<T>; facet: DataTableFacet } ) {
  const selected = new Set( ( column.getFilterValue() as string[] | undefined ) ?? [] );
  const counts = column.getFacetedUniqueValues();
  const set = ( next: Set<string> ) => column.setFilterValue( next.size ? Array.from( next ) : undefined );
  const label = selected.size === 0
    ? facet.title
    : selected.size === 1
      ? facet.options.find( option => selected.has( option.value ) )?.label ?? facet.title
      : `${ facet.title } · ${ selected.size }`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={cn( fieldSurface, fieldSize, "flex w-auto min-w-36 items-center justify-between gap-2 text-left", selected.size > 0 && "border-foreground/30" )} aria-label={`Filter by ${ facet.title.toLowerCase() }`}>
          <span className="flex min-w-0 items-center gap-2">
            <ListFilter className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{label}</span>
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 w-auto min-w-56 overflow-y-auto">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{facet.title}</DropdownMenuLabel>
        {facet.options.map( option => {
          const Icon = option.icon;
          return (
            <DropdownMenuCheckboxItem
              key={option.value}
              checked={selected.has( option.value )}
              onSelect={event => event.preventDefault()}
              onCheckedChange={checked => {
                const next = new Set( selected );
                if ( checked ) next.add( option.value ); else next.delete( option.value );
                set( next );
              }}
            >
              {Icon ? <Icon className="size-4 text-muted-foreground" /> : null}
              <span className="flex-1 whitespace-nowrap">{option.label}</span>
              <span className="ml-3 text-xs tabular-nums text-muted-foreground">{counts.get( option.value ) ?? 0}</span>
            </DropdownMenuCheckboxItem>
          );
        } )}
        {selected.size > 0 ? <>
          <DropdownMenuSeparator />
          <button type="button" onClick={() => set( new Set() )} className="flex w-full items-center gap-2 rounded-md px-(--item-px) py-(--item-py) text-sm text-muted-foreground hover:bg-accent hover:text-foreground">
            <Check className="size-4 opacity-0" />Clear filter
          </button>
        </> : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export interface DataTableProps<T extends RowData> {
  columns: DataTableColumnDef<T>[];
  data: T[];
  loading?: boolean;
  getRowId?: ( row: T, index: number ) => string;
  onRowClick?: ( row: T ) => void;
  /** Text matched by the toolbar search; omit to hide the search box. */
  searchText?: ( row: T ) => string;
  searchPlaceholder?: string;
  facets?: DataTableFacet[];
  /** Extra toolbar controls (date pickers, toggles) shown after the facet filters. */
  toolbar?: React.ReactNode;
  /** Set to false to hide the toolbar entirely (compact embedded tables). */
  showToolbar?: boolean;
  initialSorting?: SortingState;
  initialFilters?: ColumnFiltersState;
  /** Column ids kept for filtering or search but not rendered. */
  hiddenColumns?: string[];
  /** Rows per page; 0 shows every row. */
  pageSize?: number;
  /** Plural noun for the footer count ("invoices"). */
  noun?: string;
  emptyIcon?: React.ReactNode;
  emptyTitle?: React.ReactNode;
  emptyDescription?: React.ReactNode;
  rowClassName?: ( row: T ) => string | undefined;
  className?: string;
  containerClassName?: string;
}

export function DataTable<T extends RowData>( {
  columns, data, loading, getRowId, onRowClick, searchText, searchPlaceholder = "Search", facets = [], toolbar, showToolbar = true,
  initialSorting = [], initialFilters = [], hiddenColumns, pageSize = 20, noun = "rows", emptyIcon, emptyTitle = "Nothing here yet", emptyDescription,
  rowClassName, className, containerClassName,
}: DataTableProps<T> ) {
  const [ search, setSearch ] = React.useState( "" );
  const [ sorting, setSorting ] = React.useState<SortingState>( initialSorting );
  const [ columnFilters, setColumnFilters ] = React.useState<ColumnFiltersState>( initialFilters );
  const [ columnVisibility ] = React.useState<Record<string, boolean>>( () => Object.fromEntries( ( hiddenColumns ?? [] ).map( id => [ id, false ] ) ) );
  const [ pagination, setPagination ] = React.useState<PaginationState>( { pageIndex: 0, pageSize: pageSize || 10_000 } );

  const searched = React.useMemo( () => {
    const query = search.trim().toLowerCase();
    if ( !query || !searchText ) return data;
    return data.filter( row => searchText( row ).toLowerCase().includes( query ) );
  }, [ data, search, searchText ] );

  const table = useLegacyTable( {
    data: searched,
    columns,
    state: { sorting, columnFilters, pagination, columnVisibility },
    onSortingChange: setSorting,
    onColumnFiltersChange: updater => { setColumnFilters( updater ); setPagination( current => ( { ...current, pageIndex: 0 } ) ); },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    getRowId,
    autoResetPageIndex: false,
  } );

  const rows = table.getRowModel().rows;
  const filteredCount = table.getFilteredRowModel().rows.length;
  const filtersActive = search.trim().length > 0 || columnFilters.length > 0;
  const pageCount = table.getPageCount();
  const { pageIndex } = table.getState().pagination;
  const firstRow = filteredCount === 0 ? 0 : pageIndex * pagination.pageSize + 1;
  const lastRow = Math.min( filteredCount, ( pageIndex + 1 ) * pagination.pageSize );
  const visibleColumns = table.getVisibleLeafColumns().length;

  const reset = () => { setSearch( "" ); setColumnFilters( [] ); setPagination( current => ( { ...current, pageIndex: 0 } ) ); };

  return (
    <div className={className}>
      {showToolbar && ( searchText || facets.length > 0 || toolbar ) ? (
        <Toolbar>
          {searchText ? (
            <div className="relative min-w-60 flex-1">
              <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={event => { setSearch( event.target.value ); setPagination( current => ( { ...current, pageIndex: 0 } ) ); }} placeholder={searchPlaceholder} className="pl-10" aria-label={searchPlaceholder} />
            </div>
          ) : null}
          {facets.map( facet => {
            const column = table.getColumn( facet.columnId );
            return column ? <FacetedFilter key={facet.columnId} column={column} facet={facet} /> : null;
          } )}
          {toolbar}
          {filtersActive ? (
            <Button variant="ghost" className="text-muted-foreground" onClick={reset}>
              <X />Reset
            </Button>
          ) : null}
        </Toolbar>
      ) : null}

      <Table containerClassName={containerClassName}>
        <TableHeader>
          {table.getHeaderGroups().map( headerGroup => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map( header => {
                const meta = metaOf( header.column );
                return (
                  <TableHead key={header.id} className={cn( meta.align === "right" && "text-right", meta.className, meta.headerClassName )}>
                    {header.isPlaceholder ? null : flexRender( header.column.columnDef.header, header.getContext() )}
                  </TableHead>
                );
              } )}
            </TableRow>
          ) )}
        </TableHeader>
        <TableBody>
          {loading ? (
            Array.from( { length: 5 } ).map( ( _, index ) => (
              <TableRow key={index}>
                {Array.from( { length: visibleColumns } ).map( ( __, cell ) => <TableCell key={cell}><Skeleton className="h-4 w-full" /></TableCell> )}
              </TableRow>
            ) )
          ) : rows.length === 0 ? (
            <TableRow className="hover:before:bg-transparent">
              <TableCell colSpan={visibleColumns}>
                <EmptyState icon={emptyIcon ?? <Search />} title={filtersActive ? "No results match your filters" : emptyTitle}>
                  {filtersActive ? "Try a different search or clear a filter." : emptyDescription}
                </EmptyState>
              </TableCell>
            </TableRow>
          ) : rows.map( row => (
            <TableRow
              key={row.id}
              className={cn( onRowClick && "cursor-pointer", rowClassName?.( row.original ) )}
              onClick={onRowClick ? () => onRowClick( row.original ) : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onKeyDown={onRowClick ? event => { if ( event.target === event.currentTarget && ( event.key === "Enter" || event.key === " " ) ) { event.preventDefault(); onRowClick( row.original ); } } : undefined}
            >
              {row.getVisibleCells().map( cell => {
                const meta = metaOf( cell.column );
                const isActions = cell.column.id === "actions";
                return (
                  <TableCell
                    key={cell.id}
                    className={cn( meta.align === "right" && "text-right", isActions && "w-12", meta.className, meta.cellClassName )}
                    onClick={isActions ? event => event.stopPropagation() : undefined}
                    onKeyDown={isActions ? event => event.stopPropagation() : undefined}
                  >
                    {flexRender( cell.column.columnDef.cell, cell.getContext() )}
                  </TableCell>
                );
              } )}
            </TableRow>
          ) )}
        </TableBody>
      </Table>

      {!loading && filteredCount > 0 && ( pageSize > 0 && pageCount > 1 || noun ) ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <p className="tabular-nums">
            {pageCount > 1 ? `${ firstRow }–${ lastRow } of ${ filteredCount }` : `${ filteredCount }`}
            {filteredCount !== data.length ? ` (filtered from ${ data.length })` : ""} {noun}
          </p>
          {pageSize > 0 && filteredCount > Math.min( 10, pageSize ) ? (
            <div className="flex items-center gap-2">
              <span>Rows</span>
              <Select value={String( pagination.pageSize )} onValueChange={value => setPagination( { pageIndex: 0, pageSize: Number( value ) } )}>
                <SelectTrigger className="h-(--control-h-sm) w-20 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[ 10, 20, 50, 100 ].map( size => <SelectItem key={size} value={String( size )}>{size}</SelectItem> )}
                </SelectContent>
              </Select>
              <Button variant="ghost" size="icon-sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} aria-label="Previous page"><ChevronLeft /></Button>
              <span className="tabular-nums">{pageIndex + 1} / {Math.max( 1, pageCount )}</span>
              <Button variant="ghost" size="icon-sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} aria-label="Next page"><ChevronRight /></Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
