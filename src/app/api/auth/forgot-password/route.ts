import { GoldridrEmail } from "@/templates/email/goldridr-email";
import { render } from "@react-email/render";
import { createElement } from "react";
import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createPocketBasePasswordResetToken, getPocketBaseChauffeurByEmail } from "@/lib/pocketbase/operations";
import { createEmailTransport } from "@/lib/notifications/email-transports";
import { getEmailConfig } from "@/lib/notifications/config";

export async function POST( request: Request ) {
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if ( !email ) {
      return NextResponse.json( { success: false, error: "Email is required" }, { status: 400 } );
    }

    const chauffeur = await getPocketBaseChauffeurByEmail( email );

    if ( chauffeur ) {
      const token = await createPocketBasePasswordResetToken( chauffeur.id );
      const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || process.env.BASE_URL || "http://localhost:3000";
      const resetUrl = `${ baseUrl }/reset-password/${ token }`;

      try {
        const config = await getEmailConfig();
        const from = `${ config.fromName } <${ config.fromAddress }>`;
        const transport = await createEmailTransport();
        const resetContent = {
          appUrl: baseUrl, ctaUrl: resetUrl, subject: "Reset your GoldRidr password", preview: "Your password reset link expires in one hour.",
          heading: "Reset your password",
          message: `Hi ${chauffeur.name}, we received a request to reset your GoldRidr password. Use the button below to choose a new password. This link expires in one hour.`,
          ctaLabel: "Reset password", footerNote: "If you did not request this, you can safely ignore this email.",
        };
        const resetElement = createElement(GoldridrEmail, { content: resetContent });
        const [html, text] = await Promise.all([render(resetElement), render(resetElement, { plainText: true })]);
        await transport.send( {
          from,
          to: [ chauffeur.email ],
          subject: resetContent.subject,
          html,
          text,
          idempotencyKey: randomUUID(),
        } );
        await transport.close();
      } catch ( emailError ) {
        console.error( "Failed to send password reset email:", emailError );
      }
    }

    // Always return success to avoid leaking whether the email exists
    return NextResponse.json( { success: true } );
  } catch {
    return NextResponse.json( { success: false, error: "Something went wrong" }, { status: 500 } );
  }
}
