/// <reference path="../pb_data/types.d.ts" />

// Standalone invoices generated from the admin backend, independent of bookings.
migrate((app) => {
  let existing = null;
  try {
    existing = app.findCollectionByNameOrId("invoices");
  } catch (_) {
    existing = null;
  }
  if (existing) return;

  const invoices = new Collection({
    type: "base",
    name: "invoices",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      { name: "invoiceNumber", type: "text", required: true, max: 64 },
      { name: "customerName", type: "text", required: true, max: 200 },
      { name: "customerEmail", type: "text", max: 240 },
      { name: "issueDate", type: "text", max: 40 },
      { name: "dueDate", type: "text", max: 40 },
      { name: "currency", type: "text", max: 8 },
      { name: "notes", type: "text", max: 2000 },
      { name: "mode", type: "text", max: 20 },
      { name: "lineItems", type: "json", maxSize: 200000 },
      { name: "tripType", type: "text", max: 40 },
      { name: "pickupLocation", type: "text", max: 400 },
      { name: "dropoffLocation", type: "text", max: 400 },
      { name: "tripDate", type: "text", max: 40 },
      { name: "tripTime", type: "text", max: 20 },
      { name: "subtotalCents", type: "number", onlyInt: true, min: 0 },
      { name: "discountKind", type: "text", max: 20 },
      { name: "discountValue", type: "number", min: 0 },
      { name: "discountCents", type: "number", onlyInt: true, min: 0 },
      { name: "amountCents", type: "number", onlyInt: true, min: 0 },
      { name: "status", type: "text", max: 40 },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_invoices_number ON invoices (invoiceNumber)",
    ],
  });
  app.save(invoices);
}, (app) => {
  try {
    app.delete(app.findCollectionByNameOrId("invoices"));
  } catch (_) {
    // already removed
  }
});
