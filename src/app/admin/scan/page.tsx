"use client";

import { useState, useCallback } from "react";
import { Camera, CameraOff, QrCode, Keyboard, } from "lucide-react";
import { Button } from "@/components/admin-ui/button";
import { Page, PageHeader } from "@/components/admin-ui/page";
import { Input } from "@/components/admin-ui/input";
import { cn } from "@/lib/utils";
import { useQrScanner } from "./hooks/use-qr-scanner";
import { RideResult } from "./components/ride-result";

export default function ScanPage() {
  const { videoRef, canvasRef, state, errorMsg, ride, startCamera, reset, lookupPayload } = useQrScanner();
  const [manualRef, setManualRef] = useState("");
  const [showManual, setShowManual] = useState(false);

  const handleReset = useCallback(() => {
    reset();
    setManualRef("");
  }, [reset]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualRef.trim()) return;
    void lookupPayload(manualRef.trim());
  };

  return (
    <Page>
      <PageHeader title="Scan a booking" description="Point the camera at a rider's QR code to look up their ride." />

      {state === "found" && ride ? (
        <div className="max-w-3xl"><RideResult ride={ride} onReset={handleReset} /></div>
      ) : (
        <div className="max-w-3xl space-y-6">
          {/* Camera viewport */}
          <div className="relative w-full aspect-video overflow-hidden rounded-xl border border-border bg-black/50">
            <video
              ref={videoRef}
              className={cn("w-full h-full object-cover", state !== "scanning" && "hidden")}
              playsInline
              muted
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Idle / error state */}
            {(state === "idle" || state === "error") && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-muted-foreground">
                <span className="flex size-16 items-center justify-center rounded-full bg-accent">
                  {state === "error"
                    ? <CameraOff className="size-7 opacity-70" />
                    : <Camera className="size-7 opacity-70" />
                  }
                </span>
                <p className="px-6 text-center text-sm">
                  {state === "error" ? errorMsg : "Camera preview will appear here"}
                </p>
              </div>
            )}

            {/* Loading overlay */}
            {state === "loading" && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                <div className="flex flex-col items-center gap-2 text-white">
                  <QrCode className="size-8 animate-pulse" />
                  <p className="text-sm">Looking up booking…</p>
                </div>
              </div>
            )}

            {/* Scanning overlay */}
            {state === "scanning" && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="relative size-48">
                  <span className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-white rounded-tl" />
                  <span className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-white rounded-tr" />
                  <span className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-white rounded-bl" />
                  <span className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-white rounded-br" />
                  <div className="absolute inset-x-0 top-1/2 h-px bg-white/40 animate-pulse" />
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-2 flex-wrap">
            {state === "scanning" ? (
              <Button variant="outline" onClick={handleReset}>
                <CameraOff className="size-4" />
                Stop camera
              </Button>
            ) : (
              <Button onClick={startCamera} disabled={state === "loading"}>
                <Camera className="size-4" />
                {state === "error" ? "Try again" : "Start camera"}
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => setShowManual(v => !v)}
            >
              <Keyboard />
              {showManual ? "Hide manual entry" : "Enter reference manually"}
            </Button>
          </div>

          {/* Manual entry */}
          {showManual && (
            <form onSubmit={handleManualSubmit} className="flex gap-2">
              <Input
                value={manualRef}
                onChange={e => setManualRef(e.target.value.toUpperCase())}
                placeholder="e.g. ABC-1234"
                className="uppercase"
                maxLength={32}
              />
              <Button type="submit" disabled={state === "loading" || !manualRef.trim()}>
                Look up
              </Button>
            </form>
          )}

          <p className="text-xs text-muted-foreground">Needs HTTPS or localhost. Allow camera access when your browser asks.</p>
        </div>
      )}
    </Page>
  );
}
