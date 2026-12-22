"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, FileText, Loader2, MapPin, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { qk } from "@/lib/query-keys";
import { Button } from "@/components/admin-ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/admin-ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { DatePickerInput } from "@/components/ui/superfield/date-picker-input";
import { TimePickerInput } from "@/components/ui/superfield/time-picker-input";
import { SuperField } from "@/components/ui/super-field";
import { Textarea } from "@/components/ui/textarea";
import type { PreviewInvoice } from "./invoice-preview-dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

type InvoiceMode = "general" | "trip";
type TripType = "airport" | "city" | "hourly";
type DiscountKind = "none" | "percent" | "fixed";

interface DraftItem {
  id: number;
  description: string;
  detail?: string;
  quantity: string;
  rate: string;
}

export interface EditableInvoice extends PreviewInvoice {
  customerEmail: string;
  tripDate: string;
  dueDate?: string | null;
  notes?: string;
  mode?: InvoiceMode;
  lineItems?: Array<{ description: string; detail?: string; quantity: number; unitPriceCents: number }>;
  trip?: { type: string; pickupLocation: string; dropoffLocation: string; date: string; time: string } | null;
  subtotalCents?: number;
  discountKind?: "" | "percent" | "fixed";
  discountValue?: number;
}

const DATE_FORMAT: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };
const today = () => new Date().toISOString().slice(0, 10);
const dateFromValue = (value: string): Date | undefined => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (!value) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
};
const dateToValue = (date: Date | undefined): string => {
  if (!date) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const formatMoney = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
const formatPercent = (value: string) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? String(Number(numeric.toFixed(2))) : "0";
};

function blankItem(id: number): DraftItem {
  return { id, description: "", quantity: "1", rate: "" };
}

function itemAmountCents(item: DraftItem): number {
  const quantity = Number(item.quantity);
  const rate = Number(item.rate);
  if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(rate) || rate < 0) return 0;
  return Math.round(quantity * Math.round(rate * 100));
}

const draftItemsFor = (invoice?: EditableInvoice): DraftItem[] =>
  invoice?.lineItems?.length
    ? invoice.lineItems.map((item, index) => ({ id: index + 1, description: item.description, detail: item.detail, quantity: String(item.quantity), rate: String(item.unitPriceCents / 100) }))
    : [blankItem(1)];

export function GenerateInvoiceDialog({
  open,
  onOpenChange,
  onGenerated,
  invoice,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGenerated: (invoice: PreviewInvoice) => void;
  invoice?: EditableInvoice;
}) {
  const queryClient = useQueryClient();
  const editing = Boolean(invoice);
  const trip = invoice?.mode === "trip" ? invoice.trip : null;
  const nextId = useRef(draftItemsFor(invoice).length + 1);
  const mode: InvoiceMode = invoice?.mode ?? "general";
  const [customerName, setCustomerName] = useState(invoice?.customerName ?? "");
  const [customerEmail, setCustomerEmail] = useState(invoice?.customerEmail ?? "");
  const [issueDate, setIssueDate] = useState(() => invoice?.tripDate || today());
  const [dueDate, setDueDate] = useState(invoice?.dueDate ?? "");
  const [notes, setNotes] = useState(invoice?.notes ?? "");
  const [items, setItems] = useState<DraftItem[]>(() => draftItemsFor(invoice));
  const [tripType, setTripType] = useState<TripType>(() => (["airport", "city", "hourly"].includes(trip?.type ?? "") ? trip!.type as TripType : "airport"));
  const [pickupLocation, setPickupLocation] = useState(trip?.pickupLocation ?? "");
  const [dropoffLocation, setDropoffLocation] = useState(trip?.dropoffLocation ?? "");
  const [tripDate, setTripDate] = useState(() => trip?.date || today());
  const [tripTime, setTripTime] = useState(trip?.time ?? "");
  const [tripPrice, setTripPrice] = useState(trip && invoice?.subtotalCents ? String(invoice.subtotalCents / 100) : "");
  const [discountKind, setDiscountKind] = useState<DiscountKind>(invoice?.discountKind || "none");
  const [discountValue, setDiscountValue] = useState(() => {
    if (!invoice?.discountKind || !invoice.discountValue) return "";
    return String(invoice.discountKind === "fixed" ? invoice.discountValue / 100 : invoice.discountValue);
  });
  const [saving, setSaving] = useState(false);

  const subtotalCents = mode === "trip"
    ? (tripPrice.trim() !== "" && Number.isFinite(Number(tripPrice)) && Number(tripPrice) > 0 ? Math.round(Number(tripPrice) * 100) : 0)
    : items.reduce((sum, item) => sum + (item.description.trim() ? itemAmountCents(item) : 0), 0);
  const discountCents = (() => {
    if (discountKind === "none" || discountValue.trim() === "") return 0;
    const value = Number(discountValue);
    if (!Number.isFinite(value) || value <= 0) return 0;
    if (discountKind === "percent") return Math.round(subtotalCents * Math.min(100, value) / 100);
    return Math.min(subtotalCents, Math.round(value * 100));
  })();
  const totalCents = Math.max(0, subtotalCents - discountCents);

  const describedItems = items.filter(item => item.description.trim());
  const itemsValid = describedItems.length > 0 && describedItems.every(item =>
    Number(item.quantity) > 0 && item.rate.trim() !== "" && Number.isFinite(Number(item.rate)) && Number(item.rate) >= 0,
  );
  const tripValid = pickupLocation.trim().length > 0
    && (tripType === "hourly" || dropoffLocation.trim().length > 0)
    && tripPrice.trim() !== "" && Number.isFinite(Number(tripPrice)) && Number(tripPrice) > 0;
  const discountOutOfRange = discountKind === "percent" && discountValue.trim() !== "" && Number(discountValue) > 100;
  const discountTooLarge = discountKind !== "none" && subtotalCents > 0 && discountCents >= subtotalCents;
  const discountValid = discountKind === "none" || (
    discountValue.trim() !== "" && Number.isFinite(Number(discountValue)) && Number(discountValue) >= 0 && !discountOutOfRange
  );
  const canGenerate = Boolean(customerName.trim())
    && (mode === "trip" ? tripValid : itemsValid)
    && discountValid && subtotalCents > 0 && totalCents > 0 && !saving;

  const reset = () => {
    setCustomerName("");
    setCustomerEmail("");
    setIssueDate(today());
    setDueDate("");
    setNotes("");
    nextId.current = 2;
    setItems([blankItem(1)]);
    setTripType("airport");
    setPickupLocation("");
    setDropoffLocation("");
    setTripDate(today());
    setTripTime("");
    setTripPrice("");
    setDiscountKind("none");
    setDiscountValue("");
  };

  const updateItem = (id: number, patch: Partial<DraftItem>) => {
    setItems(current => current.map(item => (item.id === id ? { ...item, ...patch } : item)));
  };
  const addItem = () => {
    const id = nextId.current++;
    setItems(current => [...current, blankItem(id)]);
  };
  const removeItem = (id: number) => {
    setItems(current => (current.length > 1 ? current.filter(item => item.id !== id) : current));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canGenerate) return;
    setSaving(true);
    try {
      const discount = discountKind !== "none" && discountValue.trim() !== "" && Number(discountValue) > 0
        ? { kind: discountKind, value: discountKind === "percent" ? Number(discountValue) : Math.round(Number(discountValue) * 100) }
        : undefined;
      const payload = {
        mode,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        issueDate,
        dueDate,
        notes: notes.trim(),
        currency: "USD",
        discount,
        ...(mode === "trip"
          ? {
            trip: {
              type: tripType,
              pickupLocation: pickupLocation.trim(),
              dropoffLocation: dropoffLocation.trim(),
              date: tripDate,
              time: tripTime,
              priceCents: Math.round(Number(tripPrice) * 100),
            },
          }
          : {
            lineItems: items
              .filter(item => item.description.trim())
              .map(item => ({
                description: item.description.trim(),
                ...(item.detail ? { detail: item.detail } : {}),
                quantity: Number(item.quantity),
                unitPriceCents: Math.round(Number(item.rate) * 100),
              })),
          }),
      };
      const response = await fetch(invoice ? `/api/admin/invoices/${encodeURIComponent(invoice.number)}` : "/api/admin/invoices", {
        method: invoice ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok || !body.success) throw new Error(body.error || (editing ? "Unable to save invoice" : "Unable to generate invoice"));
      await queryClient.invalidateQueries({ queryKey: qk.invoices() });
      toast.success(`Invoice ${body.invoice.number} ${editing ? "updated" : "generated"}`);
      if (!editing) reset();
      onOpenChange(false);
      onGenerated(body.invoice);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : editing ? "Unable to save invoice" : "Unable to generate invoice");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={next => { if (!next && saving) return; onOpenChange(next); }}>
      <DialogContent className="flex max-h-[88vh] w-[calc(100%-2rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader className="px-7 pt-7 pb-5 pr-12">
            <DialogTitle className="text-xl">{invoice ? `Edit ${invoice.number}` : "General invoice"}</DialogTitle>
            <DialogDescription>{invoice ? "Changes apply to the invoice and its PDF straight away." : "Bill charges that aren't a trip. For a ride, create a trip booking instead so the customer can pay and track it online."}</DialogDescription>
          </DialogHeader>

          <ScrollArea className="min-h-0 flex-1 border-t border-border">
            <div className="px-7 py-6">
            <FieldGroup className="gap-6">
              <FieldSet className="gap-5">
                <FieldLegend variant="label" className="text-muted-foreground">Bill to</FieldLegend>
                <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="invoice-customer-name">Customer name</FieldLabel>
                    <Input
                      id="invoice-customer-name"
                      value={customerName}
                      onChange={event => setCustomerName(event.target.value)}
                      placeholder="Full name or company"
                      autoFocus
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="invoice-customer-email">Customer email</FieldLabel>
                    <Input
                      id="invoice-customer-email"
                      type="email"
                      value={customerEmail}
                      onChange={event => setCustomerEmail(event.target.value)}
                      placeholder="name@example.com"
                    />
                  </Field>
                </div>
              </FieldSet>

              <FieldSet className="gap-5">
                <FieldLegend variant="label" className="text-muted-foreground">Invoice details</FieldLegend>
                <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="invoice-issue-date">Issue date</FieldLabel>
                    <DatePickerInput
                      id="invoice-issue-date"
                      value={dateFromValue(issueDate)}
                      onChange={date => setIssueDate(dateToValue(date))}
                      placeholder="Select issue date"
                      dateFormat={DATE_FORMAT}
                    />
                  </Field>
                  <Field>
                    <div className="flex items-center justify-between gap-2">
                      <FieldLabel htmlFor="invoice-due-date">
                        Due date <span className="font-normal text-muted-foreground">(optional)</span>
                      </FieldLabel>
                      {dueDate ? (
                        <Button type="button" variant="ghost" size="xs" onClick={() => setDueDate("")} className="h-5 px-2 text-muted-foreground">
                          Clear
                        </Button>
                      ) : null}
                    </div>
                    <DatePickerInput
                      id="invoice-due-date"
                      value={dateFromValue(dueDate)}
                      onChange={date => setDueDate(dateToValue(date))}
                      placeholder="Select due date"
                      dateFormat={DATE_FORMAT}
                    />
                  </Field>
                </div>
              </FieldSet>

              {mode === "general" ? (
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-3">
                    <FieldTitle className="text-sm font-medium text-muted-foreground">Line items</FieldTitle>
                    <Button type="button" variant="ghost" size="xs" onClick={addItem} className="text-muted-foreground">
                      <Plus /> Add line item
                    </Button>
                  </div>
                  <div className="space-y-3">
                    <div className="grid grid-cols-[1fr_4.5rem_6.5rem_5.5rem_2rem] items-center gap-2 text-sm text-muted-foreground">
                      <span>Description</span>
                      <span>Qty</span>
                      <span>Rate</span>
                      <span className="text-right">Amount</span>
                      <span className="sr-only">Remove</span>
                    </div>
                    {items.map(item => (
                      <div key={item.id} className="grid grid-cols-[1fr_4.5rem_6.5rem_5.5rem_2rem] items-center gap-2">
                        <Input
                          value={item.description}
                          onChange={event => updateItem(item.id, { description: event.target.value })}
                          placeholder="e.g. Airport transfer"
                          aria-label="Line item description"
                        />
                        <Input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.quantity}
                          onChange={event => updateItem(item.id, { quantity: event.target.value })}
                          aria-label="Quantity"
                        />
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.rate}
                          onChange={event => updateItem(item.id, { rate: event.target.value })}
                          placeholder="0.00"
                          aria-label="Rate"
                        />
                        <span className="text-right text-sm tabular-nums">{formatMoney(itemAmountCents(item))}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => removeItem(item.id)}
                          disabled={items.length === 1}
                          aria-label="Remove line item"
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <FieldSet className="gap-5">
                  <FieldLegend variant="label" className="text-muted-foreground">Trip details</FieldLegend>
                  <div className="grid gap-x-6 gap-y-5 sm:grid-cols-[minmax(0,1fr)_11rem]">
                    <SuperField
                      type="select"
                      id="invoice-trip-type"
                      size="md"
                      label="Trip type"
                      value={tripType}
                      onValueChange={value => { if (value) setTripType(value as TripType); }}
                      options={[
                        { value: "airport", label: "Airport transfer" },
                        { value: "city", label: "City transfer" },
                        { value: "hourly", label: "Hourly charter" },
                      ]}
                      fieldClassName="w-full"
                    />
                    <Field>
                      <FieldLabel htmlFor="invoice-trip-price">Trip price (USD)</FieldLabel>
                      <Input
                        id="invoice-trip-price"
                        type="number"
                        min="0"
                        step="0.01"
                        value={tripPrice}
                        onChange={event => setTripPrice(event.target.value)}
                        placeholder="0.00"
                      />
                    </Field>
                  </div>
                  <SuperField
                    type="location"
                    id="invoice-pickup"
                    label="Pickup address"
                    placeholder="e.g. 921 Canal St, New Orleans, LA"
                    value={pickupLocation}
                    onChange={setPickupLocation}
                    suffix={<MapPin strokeWidth={1} />}
                  />
                  <SuperField
                    type="location"
                    id="invoice-dropoff"
                    label={tripType === "hourly" ? "Drop-off address (optional)" : "Drop-off address"}
                    placeholder="e.g. Louis Armstrong New Orleans Intl (MSY)"
                    value={dropoffLocation}
                    onChange={setDropoffLocation}
                    suffix={<MapPin strokeWidth={1} />}
                  />
                  <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="invoice-trip-date">Trip date</FieldLabel>
                      <DatePickerInput
                        id="invoice-trip-date"
                        value={dateFromValue(tripDate)}
                        onChange={date => setTripDate(dateToValue(date))}
                        placeholder="Select trip date"
                        dateFormat={DATE_FORMAT}
                      />
                    </Field>
                    <Field>
                      <div className="flex items-center justify-between gap-2">
                        <FieldLabel htmlFor="invoice-trip-time">
                          Pick-up time <span className="font-normal text-muted-foreground">(optional)</span>
                        </FieldLabel>
                        {tripTime ? (
                          <Button type="button" variant="ghost" size="xs" onClick={() => setTripTime("")} className="h-5 px-2 text-muted-foreground">
                            Clear
                          </Button>
                        ) : null}
                      </div>
                      <TimePickerInput id="invoice-trip-time" value={tripTime} onChange={setTripTime} />
                    </Field>
                  </div>
                  <FieldDescription>Enter the trip price yourself — it is not calculated from the addresses.</FieldDescription>
                </FieldSet>
              )}

              <FieldSet className="gap-5">
                <FieldLegend variant="label" className="text-muted-foreground">Discount</FieldLegend>
                <div className="grid gap-x-6 gap-y-5 sm:grid-cols-[minmax(0,1fr)_11rem]">
                  <SuperField
                    type="select"
                    id="invoice-discount-kind"
                    size="md"
                    label="Discount type"
                    value={discountKind}
                    onValueChange={value => { if (value) { setDiscountKind(value as DiscountKind); setDiscountValue(""); } }}
                    options={[
                      { value: "none", label: "No discount" },
                      { value: "percent", label: "Percentage (%)" },
                      { value: "fixed", label: "Fixed amount ($)" },
                    ]}
                    fieldClassName="w-full"
                  />
                  {discountKind !== "none" ? (
                    <Field data-invalid={discountOutOfRange || discountTooLarge}>
                      <FieldLabel htmlFor="invoice-discount-value">
                        {discountKind === "percent" ? "Percentage" : "Amount (USD)"}
                      </FieldLabel>
                      <InputGroup>
                        <InputGroupInput
                          id="invoice-discount-value"
                          type="number"
                          min="0"
                          max={discountKind === "percent" ? "100" : undefined}
                          step="0.01"
                          value={discountValue}
                          onChange={event => setDiscountValue(event.target.value)}
                          placeholder={discountKind === "percent" ? "0" : "0.00"}
                          aria-invalid={discountOutOfRange || discountTooLarge}
                        />
                        <InputGroupAddon align="inline-end">{discountKind === "percent" ? "%" : "$"}</InputGroupAddon>
                      </InputGroup>
                      {discountOutOfRange ? <FieldError>Discount percentage cannot exceed 100%.</FieldError> : null}
                      {discountTooLarge ? <FieldError>Discount must be less than the subtotal.</FieldError> : null}
                    </Field>
                  ) : null}
                </div>
              </FieldSet>

              <div className="space-y-2 border-t border-border pt-4 text-sm">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatMoney(subtotalCents)}</span>
                </div>
                {discountCents > 0 ? (
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>Discount{discountKind === "percent" ? ` (${formatPercent(discountValue)}%)` : ""}</span>
                    <span className="tabular-nums">−{formatMoney(discountCents)}</span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between font-medium">
                  <span>Total</span>
                  <span className="tabular-nums">{formatMoney(totalCents)}</span>
                </div>
              </div>

              <Field>
                <FieldLabel htmlFor="invoice-notes">
                  Notes <span className="font-normal text-muted-foreground">(optional)</span>
                </FieldLabel>
                <Textarea
                  id="invoice-notes"
                  rows={2}
                  value={notes}
                  onChange={event => setNotes(event.target.value)}
                  placeholder="Payment terms or a note shown on the invoice"
                  className="min-h-16"
                />
              </Field>
            </FieldGroup>
            </div>
          </ScrollArea>

          <DialogFooter className="border-t border-border px-7 py-5">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={!canGenerate}>
              {saving ? <Loader2 className="animate-spin" /> : editing ? <Check /> : <FileText />}
              {editing ? (saving ? "Saving…" : "Save changes") : (saving ? "Generating…" : "Generate invoice")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
