import React from "react";
import path from "node:path";
import { Document, Font, Image as PdfImage, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { DocumentLine } from "@/lib/documents/charge-lines";

const fontPath = (name: string) => path.join(process.cwd(), "src/app/fonts", name);
Font.register({ family: "GT Era Display", fonts: [
  { src: fontPath("GT-Era-Display-Regular.otf"), fontWeight: 400 },
  { src: fontPath("GT-Era-Display-Bold.otf"), fontWeight: 700 },
] });
Font.register({ family: "Engravers Gothic", src: fontPath("EngraversGothic BT.otf") });

const colors = { ink: "#20201e", muted: "#625e56", gold: "#c29e66", paper: "#f7f4ed", rule: "#d9d3c7" };
const styles = StyleSheet.create({
  page: { backgroundColor: colors.paper, color: colors.ink, fontFamily: "GT Era Display", fontSize: 9, paddingTop: 100, paddingHorizontal: 44, paddingBottom: 66 },
  header: { position: "absolute", top: 0, left: 0, right: 0, height: 72, backgroundColor: colors.ink, paddingHorizontal: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { width: 173.25, height: 36 },
  label: { fontFamily: "Engravers Gothic", fontSize: 9, letterSpacing: 1, color: colors.muted, lineHeight: 1.4 },
  headerLabel: { color: colors.gold, width: 150, textAlign: "right" },
  title: { fontSize: 24, fontWeight: 600, lineHeight: 1.25, marginBottom: 16 },
  intro: { color: colors.muted, lineHeight: 1.6, marginBottom: 20 },
  summary: { backgroundColor: "#eee9de", borderRadius: 10, padding: 12, flexDirection: "row", marginBottom: 18 },
  summaryColumn: { width: "50%", paddingRight: 12 },
  customer: { fontWeight: 600, fontSize: 12, marginTop: 7, lineHeight: 1.5 },
  value: { marginTop: 5, lineHeight: 1.55 },
  metadata: { flexDirection: "row", paddingBottom: 12, borderBottomColor: colors.rule, borderBottomWidth: 1, marginBottom: 16 },
  metadataColumn: { flex: 1, paddingRight: 12 },
  tableHead: { flexDirection: "row", justifyContent: "space-between", paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.ink },
  line: { color: colors.muted, lineHeight: 1.4, marginVertical: 3 },
  row: { flexDirection: "row", justifyContent: "space-between", borderBottomColor: colors.rule, borderBottomWidth: 1, paddingVertical: 8 },
  total: { backgroundColor: colors.ink, color: colors.paper, borderRadius: 8, paddingHorizontal: 14, borderBottomWidth: 0, marginVertical: 8 },
  rowLabel: { flexGrow: 1, flexShrink: 1, paddingRight: 20 },
  amount: { width: 106, textAlign: "right", fontWeight: 600 },
  rowDetail: { color: colors.muted, fontSize: 9, lineHeight: 1.6, marginTop: 6 },
  emphasis: { fontWeight: 600 },
  paymentDetails: { marginTop: 16 },
  footerNote: { marginTop: 8, color: colors.muted, fontSize: 9, lineHeight: 1.6 },
  footer: { position: "absolute", bottom: 28, left: 44, right: 44, flexDirection: "row", justifyContent: "space-between", borderTopColor: colors.rule, borderTopWidth: 1, paddingTop: 12, color: colors.muted, fontSize: 8 },
});

export interface GoldridrPdfProps {
  title: string;
  variant?: "invoice" | "receipt";
  number?: string;
  lines: DocumentLine[];
  intro?: string;
  footer?: string;
  customer?: { name: string; email: string };
  reference?: string;
  referenceLabel?: string;
  status?: string;
  metadata?: Array<[string, string]>;
  paymentDetails?: Array<[string, string]>;
}

export function GoldridrPdfDocument(props: GoldridrPdfProps) {
  if (props.variant === "invoice") return <GoldridrInvoiceDocument {...props} />;
  const { title, lines, intro, footer, customer, reference, status, metadata, paymentDetails } = props;
  return (
    <Document title={title} author="GoldRidr" creator="GoldRidr Chauffeur Services">
      <Page size="A4" style={styles.page}>
        <View style={styles.header} fixed>
          <PdfImage src={path.join(process.cwd(), "public/assets/images/pdf-brand-logo.png")} style={styles.brand} />
          <Text style={[styles.label, styles.headerLabel]}>Private chauffeur service</Text>
        </View>
        <Text style={styles.title}>{title}</Text>
        {intro?.trim() ? <Text style={styles.intro}>{intro}</Text> : null}
        {customer ? (
          <View style={styles.summary} wrap={false}>
            <View style={styles.summaryColumn}>
              <Text style={styles.label}>Prepared for</Text>
              <Text style={styles.customer}>{customer.name}</Text>
              <Text style={styles.value}>{customer.email}</Text>
            </View>
            <View style={styles.summaryColumn}>
              <Text style={styles.label}>Reservation</Text>
              <Text style={styles.customer}>{reference}</Text>
              {status ? <Text style={styles.value}>{status}</Text> : null}
            </View>
          </View>
        ) : null}
        {metadata?.length ? (
          <View style={styles.metadata} wrap={false}>
            {metadata.map(([label, value]) => <View key={label} style={styles.metadataColumn}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{value}</Text></View>)}
          </View>
        ) : null}
        <View style={styles.tableHead} wrap={false} minPresenceAhead={70}>
          <Text style={styles.label}>Description</Text><Text style={styles.label}>Amount</Text>
        </View>
        {lines.map((line, index) => line.amount !== undefined ? (
          <View key={index} style={[styles.row, ...(line.emphasis ? [styles.total] : [])]} wrap={false}>
            <View style={styles.rowLabel}>
              <Text style={line.emphasis ? styles.emphasis : {}}>{line.text}</Text>
              {line.detail ? <Text style={styles.rowDetail}>{line.detail}</Text> : null}
            </View>
            <Text style={styles.amount}>{line.amount}</Text>
          </View>
        ) : <Text key={index} style={styles.line}>{line.text}{line.detail ? `\n${line.detail}` : ""}</Text>)}
        {paymentDetails?.length ? <View style={styles.paymentDetails}>
          {paymentDetails.map(([label, value]) => <View key={label} style={styles.row} wrap={false}><Text style={styles.rowLabel}>{label}</Text><Text style={{ maxWidth: "60%", textAlign: "right", lineHeight: 1.5 }}>{value}</Text></View>)}
        </View> : null}
        {footer?.trim() ? <Text style={styles.footerNote}>{footer}</Text> : null}
        <View style={styles.footer} fixed>
          <Text>GoldRidr Chauffeur Services</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}


const invoiceStyles = StyleSheet.create({
  page: { backgroundColor: "#fff", color: colors.ink, fontFamily: "GT Era Display", fontSize: 10, paddingTop: 108, paddingHorizontal: 44, paddingBottom: 114 },
  logo: { position: "absolute", top: 34, left: 44, width: 150, height: 31.17 },
  heading: { flexDirection: "row", marginBottom: 50 },
  identity: { width: "54%", paddingRight: 22 },
  headerField: { width: "23%", paddingRight: 8 },
  label: { color: colors.muted, fontSize: 9, lineHeight: 1.5, marginBottom: 7 },
  title: { fontSize: 11, color: "#876633", marginBottom: 8 },
  number: { fontSize: 22, fontWeight: 600, color: "#876633", lineHeight: 1.3 },
  value: { lineHeight: 1.35 },
  parties: { flexDirection: "row", marginBottom: 24 },
  from: { width: "54%", paddingRight: 24 },
  to: { width: "46%" },
  name: { fontWeight: 600, lineHeight: 1.35, marginBottom: 4 },
  intro: { lineHeight: 1.35, marginBottom: 22, color: colors.muted },
  tableHead: { flexDirection: "row", borderTopWidth: 0.5, borderBottomWidth: 0.5, borderColor: colors.rule, paddingVertical: 9 },
  description: { width: "64%", paddingRight: 18 },
  quantity: { width: "14%" },
  price: { width: "22%", textAlign: "right" },
  row: { flexDirection: "row", paddingVertical: 9, borderBottomWidth: 0.5, borderBottomColor: colors.rule },
  detail: { color: colors.muted, fontSize: 9, lineHeight: 1.35, marginTop: 5 },
  summary: { width: "46%", alignSelf: "flex-end", marginTop: 9 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 0.5, borderBottomColor: colors.rule, paddingVertical: 7 },
  summaryLabel: { flex: 1, paddingRight: 12, lineHeight: 1.5, color: colors.muted },
  summaryAmount: { width: 88, textAlign: "right", lineHeight: 1.5 },
  total: { fontWeight: 600, color: colors.ink },
  notes: { fontSize: 8, lineHeight: 1.35, color: colors.muted, marginTop: 14 },
  footer: { position: "absolute", bottom: 35, left: 44, right: 44, flexDirection: "row", justifyContent: "space-between", borderTopWidth: 0.5, borderTopColor: colors.rule, paddingTop: 14 },
  footerLeft: { width: "54%", paddingRight: 22 },
  footerRight: { width: "46%" },
  footerNote: { fontSize: 9, lineHeight: 1.35 },
  pageNumber: { position: "absolute", bottom: 17, right: 44, fontSize: 7, color: colors.muted },
});

function GoldridrInvoiceDocument({ title, number, lines, intro, footer, customer, reference, referenceLabel, status, metadata }: GoldridrPdfProps) {
  const issued = metadata?.find(([label]) => label === "Issued")?.[1];
  const service = metadata?.find(([label]) => label === "Service")?.[1];
  const summaryStart = lines.findIndex(line => line.amount !== undefined && (line.emphasis || /^(Subtotal|Discount|Round trip discount|Price adjustment)/i.test(line.text)));
  const serviceLines = summaryStart < 0 ? lines : lines.slice(0, summaryStart);
  const settlementLines = summaryStart < 0 ? [] : lines.slice(summaryStart);
  const defaultTitle = number ? `Invoice ${number}` : "Invoice";
  return (
    <Document title={title} author="GoldRidr" creator="GoldRidr Chauffeur Services">
      <Page size="A4" style={invoiceStyles.page}>
        <PdfImage src={path.join(process.cwd(), "public/assets/images/pdf-brand-logo.png")} style={invoiceStyles.logo} fixed />
        <View style={invoiceStyles.heading} wrap={false}>
          <View style={invoiceStyles.identity}>
            <Text style={invoiceStyles.title}>{title === defaultTitle ? "Invoice" : title}</Text>
            {number ? <Text style={invoiceStyles.number}>{number}</Text> : null}
          </View>
          <View style={invoiceStyles.headerField}><Text style={invoiceStyles.label}>Issued</Text><Text style={invoiceStyles.value}>{issued || "—"}</Text></View>
          <View style={invoiceStyles.headerField}><Text style={invoiceStyles.label}>Status</Text><Text style={invoiceStyles.value}>{status || "—"}</Text></View>
        </View>
        {intro?.trim() ? <Text style={invoiceStyles.intro}>{intro}</Text> : null}
        <View style={invoiceStyles.parties} wrap={false}>
          <View style={invoiceStyles.from}>
            <Text style={invoiceStyles.label}>From</Text>
            <Text style={invoiceStyles.name}>GoldRidr</Text>
            <Text style={invoiceStyles.value}>Private chauffeur service</Text>
          </View>
          <View style={invoiceStyles.to}>
            <Text style={invoiceStyles.label}>Bill to</Text>
            <Text style={invoiceStyles.name}>{customer?.name || "—"}</Text>
            {customer?.email ? <Text style={invoiceStyles.value}>{customer.email}</Text> : null}
          </View>
        </View>
        <View style={invoiceStyles.tableHead} wrap={false} minPresenceAhead={70}>
          <Text style={[invoiceStyles.label, invoiceStyles.description]}>Description</Text>
          <Text style={[invoiceStyles.label, invoiceStyles.quantity]}>Quantity</Text>
          <Text style={[invoiceStyles.label, invoiceStyles.price]}>Price</Text>
        </View>
        {serviceLines.map((line, index) => (
          <View key={index} style={invoiceStyles.row} wrap={false}>
            <View style={invoiceStyles.description}><Text style={invoiceStyles.value}>{line.text}</Text>{line.detail ? <Text style={invoiceStyles.detail}>{line.detail}</Text> : null}</View>
            <Text style={[invoiceStyles.value, invoiceStyles.quantity]}>{line.amount !== undefined ? (line.quantity ?? "1") : ""}</Text>
            <Text style={[invoiceStyles.value, invoiceStyles.price]}>{line.amount}</Text>
          </View>
        ))}
        <View style={invoiceStyles.summary}>
          {settlementLines.filter(line => line.amount !== undefined).map((line, index) => (
            <View key={index} style={invoiceStyles.summaryRow} wrap={false}>
              <View style={invoiceStyles.summaryLabel}><Text style={line.emphasis ? invoiceStyles.total : {}}>{line.text}</Text>{line.detail ? <Text style={invoiceStyles.detail}>{line.detail}</Text> : null}</View>
              <Text style={[invoiceStyles.summaryAmount, ...(line.emphasis ? [invoiceStyles.total] : [])]}>{line.amount}</Text>
            </View>
          ))}
        </View>
        {settlementLines.filter(line => line.amount === undefined).map((line, index) => <Text key={index} style={invoiceStyles.notes}>{line.text}{line.detail ? `\n${line.detail}` : ""}</Text>)}
        <View style={invoiceStyles.footer} fixed>
          <View style={invoiceStyles.footerLeft}><Text style={invoiceStyles.label}>GoldRidr</Text>{footer?.trim() ? <Text style={invoiceStyles.footerNote}>{footer}</Text> : null}</View>
          <View style={invoiceStyles.footerRight}><Text style={invoiceStyles.label}>{referenceLabel || "Reservation"}</Text><Text style={invoiceStyles.footerNote}>{reference}</Text>{service ? <Text style={invoiceStyles.footerNote}>{service}</Text> : null}</View>
        </View>
        <Text style={invoiceStyles.pageNumber} fixed render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
      </Page>
    </Document>
  );
}
