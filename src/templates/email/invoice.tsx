import { GoldridrEmail, type EmailContent } from "./goldridr-email";
import { buildTemplateContext } from "@/lib/notifications/template-context";
import type { EmailEditableContent } from "@/lib/notifications/template-types";
export function InvoiceEmail( { content }: { content: EmailContent } ) { return <GoldridrEmail content={ content } />; }
export function invoiceContent( payload: Record<string, unknown> ): EmailEditableContent {
  const { invoice, rider } = buildTemplateContext( payload );
  const name = rider.name || "there";
  const settled = invoice.status === "paid" || invoice.status === "refunded";
  return {
    subject: `Invoice ${ invoice.number } from GoldRidr`,
    preview: settled ? `Invoice ${ invoice.number } for your records.` : `Invoice ${ invoice.number } for ${ invoice.amount }.`,
    heading: settled ? "Your invoice" : "Invoice ready",
    message: settled
      ? `Hi ${ name }, attached is invoice ${ invoice.number } for your records. The details are below.`
      : `Hi ${ name }, attached is invoice ${ invoice.number } for ${ invoice.amount }.${ invoice.dueDate ? ` Payment is due by ${ invoice.dueDate }.` : "" } The details are below.`,
    footerNote: "The invoice PDF is attached. Reply to this email with any questions.",
  };
}
