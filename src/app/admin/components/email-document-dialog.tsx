"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Loader2, Paperclip, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/admin-ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/admin-ui/dialog";
import { Input } from "@/components/admin-ui/input";
import { Skeleton } from "@/components/admin-ui/skeleton";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";

/** Something that can be emailed with a PDF attached: an invoice, a payment receipt. */
export interface EmailDocument {
  /** Unique per document; resets the form when it changes. */
  id: string;
  title: string;
  description: string;
  attachment: string;
  defaultTo: string;
  /** GET returns `{ success, email: { subject, message } }`. */
  url: string;
  /** POST `{ to, subject, message }` here; defaults to `url`. */
  sendUrl?: string;
  queryKey: readonly unknown[];
  sendLabel: string;
  sentMessage: ( to: string ) => string;
}

type EmailDefaults = { subject: string; message: string };

export function EmailDocumentDialog( { document, onClose }: { document: EmailDocument | null; onClose: () => void } ) {
  return (
    <Dialog open={ Boolean( document ) } onOpenChange={ open => { if ( !open ) onClose(); } }>
      <DialogContent className="flex max-h-[90vh] w-[calc(100%-2rem)] max-w-xl flex-col gap-0 overflow-hidden p-0">
        { document ? <EmailDocumentLoader key={ document.id } document={ document } onClose={ onClose } /> : null }
      </DialogContent>
    </Dialog>
  );
}

function EmailDocumentLoader( { document, onClose }: { document: EmailDocument; onClose: () => void } ) {
  const { data, isPending, error } = useQuery( {
    queryKey: document.queryKey,
    queryFn: async () => {
      const response = await fetch( document.url );
      const body = await response.json();
      if ( !response.ok || !body.success ) throw new Error( body.error || "Failed to load the email" );
      return body.email as EmailDefaults;
    },
  } );

  return (
    <>
      <DialogHeader className="border-b px-7 py-5 pr-16">
        <DialogTitle>{ document.title }</DialogTitle>
        <DialogDescription>{ document.description }</DialogDescription>
      </DialogHeader>
      { isPending ? (
        <div className="space-y-5 px-7 py-6">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 px-7 py-10 text-sm text-destructive">
          <AlertCircle className="size-4" />{ error.message }
        </div>
      ) : <EmailDocumentForm document={ document } defaults={ data } onClose={ onClose } /> }
    </>
  );
}

function EmailDocumentForm( { document, defaults, onClose }: { document: EmailDocument; defaults: EmailDefaults; onClose: () => void } ) {
  const [ to, setTo ] = useState( document.defaultTo );
  const [ subject, setSubject ] = useState( defaults.subject );
  const [ message, setMessage ] = useState( defaults.message );
  const [ sending, setSending ] = useState( false );
  const canSend = /^\S+@\S+\.\S+$/.test( to.trim() ) && !sending;

  const send = async ( event: React.FormEvent ) => {
    event.preventDefault();
    if ( !canSend ) return;
    setSending( true );
    try {
      const response = await fetch( document.sendUrl ?? document.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify( { to: to.trim(), subject, message } ),
      } );
      const body = await response.json();
      if ( !response.ok || !body.success ) throw new Error( body.error || "Unable to send the email" );
      toast.success( document.sentMessage( body.to ) );
      onClose();
    } catch ( error ) {
      toast.error( error instanceof Error ? error.message : "Unable to send the email" );
    } finally {
      setSending( false );
    }
  };

  return (
    <form onSubmit={ send } className="flex min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="px-7 py-6">
          <FieldGroup className="gap-5">
            <Field>
              <FieldLabel htmlFor="document-email-to">To</FieldLabel>
              <Input id="document-email-to" type="email" value={ to } onChange={ event => setTo( event.target.value ) } placeholder="name@example.com" autoFocus={ !document.defaultTo } required />
            </Field>
            <Field>
              <FieldLabel htmlFor="document-email-subject">Subject</FieldLabel>
              <Input id="document-email-subject" value={ subject } onChange={ event => setSubject( event.target.value ) } />
            </Field>
            <Field>
              <FieldLabel htmlFor="document-email-message">Message</FieldLabel>
              <Textarea id="document-email-message" rows={ 7 } value={ message } onChange={ event => setMessage( event.target.value ) } className="min-h-36" />
            </Field>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Paperclip className="size-4" />{ document.attachment }
            </p>
          </FieldGroup>
        </div>
      </ScrollArea>
      <DialogFooter className="border-t px-7 py-5">
        <Button type="button" variant="outline" onClick={ onClose } disabled={ sending }>Cancel</Button>
        <Button type="submit" disabled={ !canSend }>
          { sending ? <Loader2 className="animate-spin" /> : <Send /> }
          { sending ? "Sending…" : document.sendLabel }
        </Button>
      </DialogFooter>
    </form>
  );
}
