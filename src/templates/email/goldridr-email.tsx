import React from "react";
import { emailComponentFor } from "./components";
import {
  Body,
  Button,
  Column,
  Container,
  Font,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from "@react-email/components";
import { render } from "@react-email/render";
import { getBookingQrImageUrl, getBookingVerifyUrl } from "@/lib/booking-qr";
import { getAppUrl } from "@/lib/admin-settings";
import {
  emailDefaultContent,
  emailKey,
  emailLayout,
  RIDER_TRIP_EMAIL_TEMPLATES,
  type BookingSummary,
  type EmailLayout,
} from "./defaults";
import { stringValue } from "@/lib/notifications/template-context";
import type { EmailEditableContent } from "@/lib/notifications/template-types";
import { getEmailConfig } from "@/lib/notifications/config";
import type { RenderedEmail } from "@/lib/notifications/types";

export interface EmailContent extends EmailEditableContent, EmailLayout {
  booking?: BookingSummary;
  riderQr?: { reference: string; imageUrl: string; verifyUrl: string };
  trackingPixelUrl?: string;
}

async function contentFor(
  templateId: string,
  payload: Record<string, unknown>,
  editable?: EmailEditableContent | null,
): Promise<EmailContent> {
  const appUrl = stringValue(payload.appUrl) || (await getAppUrl());
  return {
    ...(editable || emailDefaultContent(templateId, payload)),
    ...emailLayout(templateId, payload, appUrl),
  };
}

const colors = {
  black: "#000000",
  surface: "#0c0c0b",
  surfaceRaised: "#141312",
  gold: "#c29e66",
  ink: "#f5f2eb",
  bodyText: "#d0cbc2",
  muted: "#aaa398",
  rule: "#34312c",
  paper: "#141312",
  paperInk: "#f5f2eb",
  paperMuted: "#b8b1a6",
  paperLabel: "#c29e66",
  paperReference: "#aaa398",
  accentInk: "#c29e66",
  headerGold: "#c29e66",
};

const type = {
  body: "16px",
  compact: "13px",
  micro: "11px",
  total: "21px",
  display: "34px",
  heading: "38px",
};
const labelStyle = {
  color: colors.muted,
  fontFamily: "GT Era Display, Arial, sans-serif",
  fontSize: "12px",
  fontWeight: "500",
  letterSpacing: "1.2px",
  lineHeight: "16px",
  margin: "0",
  textTransform: "uppercase" as const,
};

function Detail({
  label,
  value,
  align = "left",
  width,
}: {
  label: string;
  value: string;
  align?: "left" | "right";
  width?: string;
}) {
  return (
    <Column align={align} style={{ verticalAlign: "top", ...(width ? { width } : {}) }}>
      <Text style={labelStyle}>{label}</Text>
      <Text
        style={{
          color: colors.ink,
          fontFamily: "GT Era Display, Arial, sans-serif",
          fontSize: type.body,
          fontWeight: "600",
          lineHeight: "22px",
          margin: "6px 0 0",
          overflowWrap: "anywhere",
        }}
      >
        {value}
      </Text>
    </Column>
  );
}

function ReturnTripSection({
  trip,
}: {
  trip: NonNullable<NonNullable<EmailContent["booking"]>["returnTrip"]>;
}) {
  const cancelled = ["Cancelled", "Rejected"].includes(trip.statusLabel);
  const route = [trip.pickup, trip.dropoff].filter(Boolean).join(" → ");
  return (
    <>
      <Hr style={{ borderColor: colors.rule, margin: "0 22px", width: "auto" }} />
      <Section style={{ padding: "22px" }}>
        <Row>
          <Column>
            <Text style={{ ...labelStyle, color: colors.accentInk }}>Return leg</Text>
          </Column>
          {cancelled ? (
            <Column align="right">
              <Text style={labelStyle}>{trip.statusLabel}</Text>
            </Column>
          ) : null}
        </Row>
        <Row style={{ marginTop: "14px" }}>
          <Detail label="Date" value={trip.date} width="62%" />
          <Detail label="Pickup" value={trip.time} align="right" width="38%" />
        </Row>
        {route ? (
          <Text
            style={{
              color: colors.bodyText,
              fontFamily: "GT Era Display, Arial, sans-serif",
              fontSize: "14px",
              lineHeight: "22px",
              margin: "14px 0 0",
            }}
          >
            {route}
          </Text>
        ) : null}
        {trip.flightNumber ? (
          <Text style={{ ...labelStyle, margin: "10px 0 0" }}>Flight {trip.flightNumber}</Text>
        ) : null}
      </Section>
    </>
  );
}

function BookingCard({
  booking,
  assetUrl,
}: {
  booking: NonNullable<EmailContent["booking"]>;
  assetUrl: string;
}) {
  const details = [
    booking.passengers ? ["Passengers", booking.passengers] : null,
    booking.flightNumber ? ["Flight", booking.flightNumber] : null,
    booking.terminal ? ["Terminal", booking.terminal] : null,
    booking.duration ? ["Duration", booking.duration] : null,
  ].filter(Boolean) as Array<[string, string]>;
  return (
    <Section
      style={{
        backgroundColor: colors.surfaceRaised,
        border: `1px solid ${colors.rule}`,
        overflow: "hidden",
        marginTop: "36px",
      }}
    >
      <Section
        style={{
          backgroundColor: "#1d1b18",
          borderBottom: `1px solid ${colors.rule}`,
          padding: "20px 22px",
        }}
      >
        <Row>
          <Detail label="Reservation" value={booking.reference} />
          <Column align="right" style={{ verticalAlign: "bottom" }}>
            <Text style={{ ...labelStyle, color: colors.accentInk }}>
              {booking.statusLabel}
            </Text>
          </Column>
        </Row>
      </Section>
      <Section style={{ padding: "24px 22px 20px" }}>
        <Text style={{ ...labelStyle, color: colors.accentInk, margin: "0 0 20px" }}>
          {booking.leg ? `${booking.service} · ${booking.leg}` : booking.returnTrip ? `${booking.service} · Round trip` : booking.service}
        </Text>
        {booking.returnTrip ? (
          <Text style={{ ...labelStyle, margin: "0 0 12px" }}>Outbound leg</Text>
        ) : null}
        <Row>
          <Detail label="Date" value={booking.date} width="62%" />
          <Detail label="Pickup" value={booking.time} align="right" width="38%" />
        </Row>
      </Section>
      <Hr style={{ borderColor: colors.rule, margin: "0 22px", width: "auto" }} />
      <Section style={{ padding: "22px" }}>
        <Row>
          <Column style={{ verticalAlign: "top", width: "34px" }}>
            <Img
              src={`${assetUrl}/assets/images/email-pickup-marker.webp`}
              alt=""
              width="22"
              height="22"
              style={{ display: "block" }}
            />
          </Column>
          <Column style={{ verticalAlign: "top" }}>
            <Text style={labelStyle}>Pickup location</Text>
            <Text
              style={{
                color: colors.bodyText,
                fontFamily: "GT Era Display, Arial, sans-serif",
                fontSize: "14px",
                lineHeight: "22px",
                margin: "7px 0 0",
              }}
            >
              {booking.pickup}
            </Text>
          </Column>
        </Row>
        {booking.dropoff ? (
          <>
            <Hr style={{ borderColor: colors.rule, margin: "18px 0" }} />
            <Row>
              <Column style={{ verticalAlign: "top", width: "34px" }}>
                <Img
                  src={`${assetUrl}/assets/images/email-dropoff-marker.webp`}
                  alt=""
                  width="22"
                  height="22"
                  style={{ display: "block" }}
                />
              </Column>
              <Column style={{ verticalAlign: "top" }}>
                <Text style={labelStyle}>Destination</Text>
                <Text
                  style={{
                    color: colors.bodyText,
                    fontFamily: "GT Era Display, Arial, sans-serif",
                    fontSize: "14px",
                    lineHeight: "22px",
                    margin: "7px 0 0",
                  }}
                >
                  {booking.dropoff}
                </Text>
              </Column>
            </Row>
          </>
        ) : null}
      </Section>
      {booking.returnTrip ? <ReturnTripSection trip={booking.returnTrip} /> : null}
      {details.length ? (
        <>
          <Hr style={{ borderColor: colors.rule, margin: "0 22px", width: "auto" }} />
          <Section style={{ padding: "20px 22px" }}>
            <Row>
              {details.map(([label, value]) => (
                <Column
                  key={label}
                  style={{ paddingRight: "8px", verticalAlign: "top" }}
                >
                  <Text style={labelStyle}>{label}</Text>
                  <Text
                    style={{
                      color: colors.ink,
                      fontFamily: "GT Era Display, Arial, sans-serif",
                      fontSize: type.compact,
                      fontWeight: "600",
                      lineHeight: "20px",
                      margin: "6px 0 0",
                    }}
                  >
                    {value}
                  </Text>
                </Column>
              ))}
            </Row>
          </Section>
        </>
      ) : null}
      {booking.notes ? (
        <>
          <Hr style={{ borderColor: colors.rule, margin: "0 22px", width: "auto" }} />
          <Section style={{ padding: "20px 22px" }}>
            <Text style={labelStyle}>Special requests</Text>
            <Text
              style={{
                color: colors.bodyText,
                fontFamily: "GT Era Display, Arial, sans-serif",
                fontSize: "14px",
                lineHeight: "22px",
                margin: "7px 0 0",
              }}
            >
              {booking.notes}
            </Text>
          </Section>
        </>
      ) : null}
      {booking.estimate ? (
        <Section
          style={{ backgroundColor: "#1d1b18", borderTop: `1px solid ${colors.rule}`, padding: "20px 22px" }}
        >
          <Row>
            <Column>
              <Text
                style={{
                  color: colors.paperMuted,
                  fontFamily: "GT Era Display, Arial, sans-serif",
                  fontSize: "12px",
                  margin: 0,
                }}
              >
                {booking.estimateLabel || "Estimated total"}
              </Text>
            </Column>
            <Column align="right">
              <Text
                style={{
                  color: colors.paperInk,
                  fontFamily: "GT Era Display, Arial, sans-serif",
                  fontSize: type.total,
                  fontWeight: "600",
                  letterSpacing: "-0.4px",
                  margin: 0,
                }}
              >
                {booking.estimate}
              </Text>
            </Column>
          </Row>
        </Section>
      ) : null}
    </Section>
  );
}

function RiderQrCode({ qr }: { qr: NonNullable<EmailContent["riderQr"]> }) {
  return (
    <Section
      style={{
        backgroundColor: colors.paper,
        border: `1px dashed #554936`,
        marginTop: "28px",
        padding: "24px 22px",
        textAlign: "center",
      }}
    >
      <Text
        style={{
          ...labelStyle,
          color: colors.paperLabel,
          margin: "0 0 14px",
        }}
      >
        Your journey pass
      </Text>
      <Link
        href={qr.verifyUrl}
        style={{ display: "inline-block", textDecoration: "none" }}
      >
        <Img
          src={qr.imageUrl}
          alt={`QR code for booking ${qr.reference}`}
          width="136"
          height="136"
          style={{ display: "block", margin: "0 auto", backgroundColor: "#ffffff", padding: "10px" }}
        />
      </Link>
      <Text
        style={{
          color: colors.paperInk,
          fontFamily: "GT Era Display, Arial, sans-serif",
          fontSize: type.compact,
          lineHeight: "20px",
          margin: "15px 0 0",
        }}
      >
        Show this code to your chauffeur, or tap it to open your trip.
      </Text>
      <Text
        style={{
          color: colors.paperReference,
          fontFamily: "GT Era Display, Arial, sans-serif",
          fontSize: type.micro,
          letterSpacing: "0.5px",
          margin: "7px 0 0",
        }}
      >
        {qr.reference}
      </Text>
    </Section>
  );
}

export function GoldridrEmail({ content }: { content: EmailContent }) {
  const assetUrl = content.appUrl.replace(/\/$/, "");
  const fontUrl = `${assetUrl}/assets/fonts`;
  return (
    <Html lang="en">
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="dark" />
        <meta name="supported-color-schemes" content="dark" />
        <style>{`
          @media only screen and (max-width: 480px) {
            .email-body { padding: 0 !important; }
            .email-content { padding: 28px 20px !important; }
            .email-header { padding: 24px 20px !important; }
            .email-heading { font-size: 30px !important; line-height: 36px !important; }
            .email-footer { padding: 24px 20px !important; }
            .email-tagline { display: none !important; }
          }
          a { overflow-wrap: anywhere; }
        `}</style>
        <Font
          fontFamily="GT Era Display"
          fallbackFontFamily={["Arial", "Helvetica", "sans-serif"]}
          webFont={{
            url: `${fontUrl}/GT-Era-Display-Regular.woff2`,
            format: "woff2",
          }}
        />
        <Font
          fontFamily="GT Era Display"
          fontWeight={700}
          fallbackFontFamily={["Arial", "Helvetica", "sans-serif"]}
          webFont={{ url: `${fontUrl}/GT-Era-Display-Bold.woff2`, format: "woff2" }}
        />
      </Head>
      <Preview>
        {content.preview || "GoldRidr private chauffeur service"}
      </Preview>
      <Body
        className="email-body"
        style={{
          backgroundColor: colors.black,
          fontFamily: "GT Era Display, Arial, sans-serif",
          margin: 0,
          padding: "40px 12px",
        }}
      >
        <Container
          style={{
            backgroundColor: colors.surface,
            borderTop: `3px solid ${colors.gold}`,
            margin: "0 auto",
            maxWidth: "600px",
            overflow: "hidden",
          }}
        >
          <Section
            className="email-header"
            style={{
              backgroundColor: colors.black,
              padding: "30px 36px",
            }}
          >
            <Row>
              <Column>
                <Img
                  src={`${assetUrl}/assets/images/email-brand-logo.webp`}
                  alt="GoldRidr"
                  width="173"
                  height="36"
                  style={{ display: "block" }}
                />
              </Column>
              <Column className="email-tagline" align="right" style={{ verticalAlign: "middle" }}>
                <Text style={{ ...labelStyle, color: colors.headerGold }}>
                  Private chauffeur service
                </Text>
              </Column>
            </Row>
          </Section>
          <Section className="email-content" style={{ padding: "40px 36px 36px" }}>
            <Heading
              className="email-heading"
              style={{
                color: colors.ink,
                fontFamily: "GT Era Display, Arial, sans-serif",
                fontSize: type.heading,
                fontWeight: "400",
                letterSpacing: "-0.025em",
                lineHeight: "44px",
                margin: "0 0 20px",
              }}
            >
              {content.heading || "GoldRidr"}
            </Heading>
            <Text
              style={{
                color: colors.bodyText,
                fontFamily: "GT Era Display, Arial, sans-serif",
                fontSize: type.body,
                fontWeight: "400",
                lineHeight: "26px",
                margin: 0,
                whiteSpace: "pre-line",
              }}
            >
              {content.message}
            </Text>
            {content.ctaUrl ? (
              <Button
                href={content.ctaUrl}
                style={{
                  backgroundColor: colors.gold,
                  color: colors.black,
                  display: "inline-block",
                  fontFamily: "GT Era Display, Arial, sans-serif",
                  fontSize: "12px",
                  fontWeight: "500",
                  letterSpacing: "0.6px",
                  marginTop: "24px",
                  padding: "16px 24px",
                  textDecoration: "none",
                  textTransform: "uppercase",
                }}
              >
                {content.ctaLabel || "Open booking"}
              </Button>
            ) : null}
            {content.booking ? (
              <BookingCard booking={content.booking} assetUrl={assetUrl} />
            ) : null}
            {content.details?.length ? (
              <Section
                style={{
                  borderTop: `1px solid ${colors.rule}`,
                  borderBottom: `1px solid ${colors.rule}`,
                  marginTop: "28px",
                  padding: "10px 0",
                }}
              >
                {content.details.map(([label, value]) => (
                  <Text
                    key={label}
                    style={{
                      color: colors.bodyText,
                      fontFamily: "GT Era Display, Arial, sans-serif",
                      fontSize: "14px",
                      lineHeight: "22px",
                      margin: "10px 0",
                    }}
                  >
                    <strong style={{ color: colors.ink, fontWeight: "600" }}>
                      {label}
                    </strong>
                    <span style={{ color: colors.accentInk }}> · </span>
                    {value}
                  </Text>
                ))}
              </Section>
            ) : null}
            {content.riderQr ? <RiderQrCode qr={content.riderQr} /> : null}

          </Section>
          <Section
            className="email-footer"
            style={{
              backgroundColor: "#151412",
              borderTop: `1px solid ${colors.rule}`,
              padding: "28px 36px",
            }}
          >
            <Text
              style={{
                ...labelStyle,
                color: colors.headerGold,
                margin: 0,
              }}
            >
              GoldRidr
            </Text>
            <Text
              style={{
                color: "#c1bbb0",
                fontFamily: "GT Era Display, Arial, sans-serif",
                fontSize: "12px",
                lineHeight: "18px",
                margin: "6px 0 0",
              }}
            >
              {content.footerNote ||
                "A considered journey, from the first confirmation to your arrival."}
            </Text>
          </Section>
        </Container>
        {content.trackingPixelUrl ? (
          <Img
            src={content.trackingPixelUrl}
            alt=""
            width="1"
            height="1"
            style={{ display: "block", height: "1px", width: "1px" }}
          />
        ) : null}
      </Body>
    </Html>
  );
}

function withQr(
  templateId: string,
  content: EmailContent,
  reference: string,
  passengerEmail: string,
): EmailContent {
  if (!RIDER_TRIP_EMAIL_TEMPLATES.has(emailKey(templateId)) || !reference)
    return content;
  return {
    ...content,
    riderQr: {
      reference,
      imageUrl: getBookingQrImageUrl(content.appUrl, reference, passengerEmail),
      verifyUrl: getBookingVerifyUrl(content.appUrl, reference, passengerEmail),
    },
  };
}

export async function renderEmailPreview(
  templateId: string,
  payload: Record<string, unknown>,
  editable?: EmailEditableContent | null,
): Promise<{ subject: string; preview: string; html: string; text: string }> {
  const baseContent = await contentFor(templateId, payload, editable);
  const reference = stringValue(payload.bookingReference);
  const content = withQr(
    templateId,
    baseContent,
    reference,
    stringValue(payload.passengerEmail) || "passenger@example.com",
  );
  const Template = emailComponentFor(templateId);
  const element = <Template content={content} />;
  const [html, text] = await Promise.all([
    render(element),
    render(element, { plainText: true }),
  ]);
  return {
    subject: content.subject || "",
    preview: content.preview || "",
    html,
    text,
  };
}

export async function renderNotificationEmail(
  templateId: string,
  recipient: string,
  payload: Record<string, unknown>,
  idempotencyKey: string,
  trackingPixelUrl?: string,
  editable?: EmailEditableContent | null,
): Promise<RenderedEmail> {
  const config = await getEmailConfig();
  const baseContent = await contentFor(templateId, payload, editable);
  const content = withQr(
    templateId,
    baseContent,
    stringValue(payload.bookingReference),
    stringValue(payload.passengerEmail) || recipient,
  );
  const Template = emailComponentFor(templateId);
  const element = <Template content={{ ...content, trackingPixelUrl }} />;
  const [html, text] = await Promise.all([
    render(element),
    render(element, { plainText: true }),
  ]);
  return {
    from: `${config.fromName} <${config.fromAddress}>`,
    replyTo: config.replyTo,
    to: [recipient],
    subject: content.subject || "",
    html,
    text,
    tags: {
      notification_id: String(payload.notificationId || ""),
      booking_reference: String(payload.bookingReference || ""),
    },
    idempotencyKey,
  };
}
