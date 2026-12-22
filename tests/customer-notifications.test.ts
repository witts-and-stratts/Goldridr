import assert from "node:assert/strict";
import test from "node:test";
import { bookingStatusEvent, defaultCustomerNotificationSettings, normalizeCustomerNotificationSettings } from "../src/lib/customer-notification-events";
import { bookingStatusVariant, emailDefaultContent, emailLayout } from "../src/templates/email/defaults";
import { smsDraftBody } from "../src/lib/notifications/sms-program";
import { buildTemplateContext } from "../src/lib/notifications/template-context";
import { SAMPLE_PAYLOAD } from "../src/lib/notifications/template-registry";

test( "customer notification settings default on, except the payment receipt text", () => {
  const settings = defaultCustomerNotificationSettings();
  assert.equal( settings.refund_issued.email, true );
  assert.equal( settings.refund_issued.sms, true );
  assert.equal( settings.payment_received.sms, false );
  assert.equal( settings.payment_reminder.email, false, "payment reminders are SMS only" );
} );

test( "stored settings override defaults but cannot enable unsupported channels", () => {
  const settings = normalizeCustomerNotificationSettings( { booking_cancelled: { sms: false }, payment_reminder: { email: true }, unknown: { email: true } } );
  assert.equal( settings.booking_cancelled.sms, false );
  assert.equal( settings.booking_cancelled.email, true );
  assert.equal( settings.payment_reminder.email, false );
  assert.equal( "unknown" in settings, false );
} );

test( "booking statuses map to the right event and template variant", () => {
  assert.equal( bookingStatusEvent( "confirmed" ), "booking_confirmed" );
  assert.equal( bookingStatusEvent( "cancelled" ), "booking_cancelled" );
  assert.equal( bookingStatusEvent( "payment_expired" ), "hold_expired" );
  assert.equal( bookingStatusEvent( "completed" ), "status_updates" );
  assert.equal( bookingStatusVariant( "rejected" ), "cancelled" );
  assert.equal( bookingStatusVariant( "payment_expired" ), "expired" );
  assert.equal( bookingStatusVariant( "in_progress" ), "updated" );
} );

const refundPayload = {
  ...SAMPLE_PAYLOAD,
  payment: { amountCents: 33300, currency: "USD", method: "card", cardLast4: "4242", refundAmountCents: 16650, refundedCents: 16650, refundLegs: [ "return" ], fullyRefunded: false },
};

test( "payment variables format amounts and the legs a refund cancelled", () => {
  const { payment } = buildTemplateContext( refundPayload );
  assert.equal( payment.amount, "$333.00" );
  assert.equal( payment.method, "card ending 4242" );
  assert.equal( payment.refundAmount, "$166.50" );
  assert.equal( payment.refundLegs, "return leg" );
} );

test( "refund messages name the amount and the cancelled leg", () => {
  assert.match( smsDraftBody( "payment_refund", refundPayload ), /refunded \$166\.50 on booking GR-7F3K2/ );
  const email = emailDefaultContent( "payment_refund", refundPayload );
  assert.equal( email.heading, "Partial refund issued" );
  assert.match( email.message ?? "", /return leg of your round trip/ );
  assert.deepEqual( emailLayout( "payment_refund", refundPayload, "https://app.example" ).details?.[ 0 ], [ "Refunded", "$166.50" ] );
} );

test( "a cancelled leg says the rest of the trip stands", () => {
  const payload = { ...SAMPLE_PAYLOAD, status: "cancelled", leg: "return", returnLeg: null };
  assert.match( emailDefaultContent( "booking_status", payload ).message ?? "", /return leg of your round trip GR-7F3K2 has been cancelled\. The rest of your trip is unchanged/ );
  assert.match( smsDraftBody( "booking_status", payload ), /GR-7F3K2 \(return leg\) has been cancelled/ );
} );
