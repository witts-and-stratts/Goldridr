import sharp from "sharp";
import ErrorCorrectLevel from "qr.js/lib/ErrorCorrectLevel";
import QRCodeGenerator from "qr.js/lib/QRCode";
import { getAppUrl } from "@/lib/admin-settings";
import { getBookingVerifyUrl } from "@/lib/booking-qr";

// export const runtime = "nodejs";

export async function GET( request: Request ) {
  const url = new URL( request.url );
  const reference = url.searchParams.get( "reference" )?.trim().toUpperCase() || "";
  const email = url.searchParams.get( "email" )?.trim().toLowerCase() || "";

  if ( !/^[A-Z0-9-]{4,32}$/.test( reference ) || !email || email.length > 254 ) {
    return Response.json(
      { success: false, error: "A valid booking reference and email are required" },
      { status: 400 }
    );
  }

  const appUrl = await getAppUrl() || url.origin;
  const verifyUrl = getBookingVerifyUrl( appUrl, reference, email );
  const qr = new QRCodeGenerator( -1, ErrorCorrectLevel.M );
  qr.addData( verifyUrl );
  qr.make();
  const cells = qr.modules;
  const quietZone = 4;
  const gridSize = cells.length + quietZone * 2;
  const size = 512;
  const scale = Math.max( 1, Math.floor( size / gridSize ) );
  const offset = Math.floor( ( size - gridSize * scale ) / 2 );
  const pixels = Buffer.alloc( size * size * 4, 255 );
  for ( let rowIndex = 0; rowIndex < cells.length; rowIndex++ ) {
    for ( let cellIndex = 0; cellIndex < cells[rowIndex].length; cellIndex++ ) {
      if ( !cells[rowIndex][cellIndex] ) continue;
      const x0 = offset + ( cellIndex + quietZone ) * scale;
      const y0 = offset + ( rowIndex + quietZone ) * scale;
      for ( let y = y0; y < y0 + scale; y++ ) {
        for ( let x = x0; x < x0 + scale; x++ ) {
          const index = ( y * size + x ) * 4;
          pixels[index] = 17;
          pixels[index + 1] = 17;
          pixels[index + 2] = 17;
        }
      }
    }
  }
  const png = await sharp( pixels, { raw: { width: size, height: size, channels: 4 } } )
    .png( { palette: true, compressionLevel: 9 } )
    .toBuffer();

  return new Response( new Uint8Array( png ), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `inline; filename="${ reference }-qr.png"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  } );
}
