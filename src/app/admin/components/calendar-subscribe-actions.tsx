"use client";

import { useEffect, useState } from "react";
import { CalendarPlus, Check, Copy, Loader2, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/admin-ui/button";
import { ConfirmDialog } from "@/components/admin-ui/confirm-dialog";

function getFeedUrl( token: string ) {
  const origin = ( process.env.NEXT_PUBLIC_BASE_URL || window.location.origin ).replace( /\/$/, "" ).replace( /^http:/, "https:" );
  return `${ origin }/api/admin/bookings/feed?token=${ encodeURIComponent( token ) }`;
}

export function CalendarSubscribeActions() {
  const [feedToken, setFeedToken] = useState<string | null>( null );
  const [hasActiveFeed, setHasActiveFeed] = useState( false );
  const [isLoading, setIsLoading] = useState( true );
  const [isCreating, setIsCreating] = useState( false );
  const [replaceOpen, setReplaceOpen] = useState( false );
  const [copied, setCopied] = useState( false );
  const feedUrl = feedToken ? getFeedUrl( feedToken ) : null;

  useEffect( () => {
    void fetch( "/api/admin/bookings/feed-token" )
      .then( async response => {
        const data = await response.json() as { active?: boolean; error?: string };
        if ( !response.ok ) throw new Error( data.error || "Unable to load calendar feed status" );
        setHasActiveFeed( Boolean( data.active ) );
      } )
      .catch( error => toast.error( error instanceof Error ? error.message : "Unable to load calendar feed status" ) )
      .finally( () => setIsLoading( false ) );
  }, [] );

  const createFeed = async () => {
    setIsCreating( true );
    try {
      const response = await fetch( "/api/admin/bookings/feed-token", { method: "POST" } );
      const data = await response.json() as { success?: boolean; token?: string; error?: string };
      if ( !response.ok || !data.success || !data.token ) throw new Error( data.error || "Unable to create calendar feed" );
      setFeedToken( data.token );
      setHasActiveFeed( true );
      toast.success( "Calendar subscription link created" );
    } finally {
      setIsCreating( false );
    }
  };

  const subscribe = async () => {
    try {
      await createFeed();
    } catch ( error ) {
      toast.error( error instanceof Error ? error.message : "Unable to create calendar feed" );
    }
  };

  const copyFeedUrl = async () => {
    if ( !feedUrl ) return;
    await navigator.clipboard.writeText( feedUrl );
    setCopied( true );
    toast.success( "Feed URL copied" );
    window.setTimeout( () => setCopied( false ), 2000 );
  };

  if ( feedUrl ) {
    return <>
      <Button variant="outline" asChild>
        <a href={feedUrl}><Smartphone /> Apple Calendar</a>
      </Button>
      <Button variant="outline" size="icon" onClick={copyFeedUrl} aria-label="Copy calendar feed URL" title="Copy calendar feed URL">
        {copied ? <Check className="text-success" /> : <Copy />}
      </Button>
    </>;
  }

  return <>
    <Button
      variant="outline"
      onClick={() => { if ( hasActiveFeed ) setReplaceOpen( true ); else void subscribe(); }}
      disabled={isLoading || isCreating}
    >
      {isLoading || isCreating ? <Loader2 className="animate-spin" /> : <CalendarPlus />}
      {hasActiveFeed ? "Replace feed" : "Subscribe"}
    </Button>
    <ConfirmDialog
      open={replaceOpen}
      onOpenChange={setReplaceOpen}
      title="Replace active calendar feed?"
      description="Existing subscriptions will stop updating. Create a new feed link and resubscribe with it."
      confirmLabel="Replace feed"
      pendingLabel="Replacing…"
      onConfirm={createFeed}
    />
  </>;
}
