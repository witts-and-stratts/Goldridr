"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  Check,
  Copy,
  ExternalLink,
  Inbox,
  Loader2,
  Mail,
  MessageSquareText,
  MoreHorizontal,
  RefreshCw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/admin-ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/admin-ui/dropdown-menu";
import { Page, PageHeader } from "@/components/admin-ui/page";
import { cn } from "@/lib/utils";
import { DataTable, DataTableColumnHeader, facetFilter, type DataTableColumnDef } from "@/components/admin-ui/data-table";
import { Input } from "@/components/admin-ui/input";
import { Status, type StatusTone } from "@/components/admin-ui/status";
import { Textarea } from "@/components/ui/textarea";

interface SmsMessage {
  sid: string;
  accountSid: string | null;
  from: string;
  to: string;
  body: string;
  status: string;
  errorMessage: string | null;
  dateCreated: string;
  dateUpdated: string;
}

interface TestingDashboardProps {
  mailpitUrl: string;
  emailTransport: string;
  smsTransport: string;
}

function statusTone( status: string ): StatusTone {
  if ( status === "delivered" || status === "sent" ) return "success";
  if ( status === "failed" || status === "undelivered" ) return "danger";
  return "neutral";
}

const copyText = ( text: string, label: string ) =>
  navigator.clipboard.writeText( text ).then( () => toast.success( `${ label } copied` ), () => toast.error( `Unable to copy ${ label.toLowerCase() }` ) );

function Panel( { icon: Icon, title, description, className, bodyClassName, children }: { icon: React.ComponentType<{ className?: string }>; title: string; description?: React.ReactNode; className?: string; bodyClassName?: string; children: React.ReactNode } ) {
  return (
    <section className={ cn( "overflow-hidden rounded-xl border bg-card/40", className ) }>
      <header className="flex items-center gap-3 border-b px-6 py-4">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand/12 text-brand"><Icon className="size-4" /></span>
        <div className="min-w-0">
          <h2 className="font-display text-base leading-6">{ title }</h2>
          { description ? <p className="text-xs text-muted-foreground">{ description }</p> : null }
        </div>
      </header>
      <div className={ cn( "p-6", bodyClassName ) }>{ children }</div>
    </section>
  );
}

function Fact( { label, children }: { label: string; children: React.ReactNode } ) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{ label }</dt>
      <dd className="mt-0.5 break-words">{ children }</dd>
    </div>
  );
}

export function TestingDashboard( { mailpitUrl, emailTransport, smsTransport }: TestingDashboardProps ) {
  const [ messages, setMessages ] = useState<SmsMessage[]>( [] );
  const [ loading, setLoading ] = useState( true );
  const [ sending, setSending ] = useState( false );
  const [ clearing, setClearing ] = useState( false );
  const [ testTo, setTestTo ] = useState( "+17135550123" );
  const [ testFrom, setTestFrom ] = useState( "+17135550000" );
  const [ testBody, setTestBody ] = useState( "Goldridr test SMS from the local mock." );

  const load = async () => {
    try {
      setLoading( true );
      const response = await fetch( "/api/admin/testing/sms?limit=50" );
      const data = await response.json();
      if ( data.success ) {
        setMessages( data.messages );
      } else {
        toast.error( data.error || "Failed to load mock SMS messages" );
      }
    } catch {
      toast.error( "Failed to load mock SMS messages" );
    } finally {
      setLoading( false );
    }
  };

  useEffect( () => {
    void load();
  }, [] );

  const sendMessage = async () => {
    try {
      setSending( true );
      const response = await fetch( "/api/admin/testing/sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify( {
          to: testTo,
          from: testFrom,
          body: testBody,
        } ),
      } );
      const data = await response.json();
      if ( !data.success ) {
        toast.error( data.error || "Failed to queue mock SMS" );
        return;
      }
      toast.success( "Mock SMS queued" );
      setMessages( current => [ data.message, ...current ] );
    } catch {
      toast.error( "Failed to queue mock SMS" );
    } finally {
      setSending( false );
    }
  };

  const updateStatus = async ( sid: string, status: string ) => {
    const response = await fetch( "/api/admin/testing/sms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify( { sid, status } ),
    } );
    const data = await response.json();
    if ( !data.success ) {
      toast.error( data.error || "Failed to update status" );
      return;
    }
    setMessages( current => current.map( item => item.sid === sid ? { ...item, status, dateUpdated: new Date().toISOString() } : item ) );
    toast.success( "Status updated" );
  };

  const clearMessages = async () => {
    try {
      setClearing( true );
      const response = await fetch( "/api/admin/testing/sms", { method: "DELETE" } );
      const data = await response.json();
      if ( !data.success ) {
        toast.error( data.error || "Failed to clear mock SMS" );
        return;
      }
      setMessages( [] );
      toast.success( "Mock SMS inbox cleared" );
    } catch {
      toast.error( "Failed to clear mock SMS" );
    } finally {
      setClearing( false );
    }
  };

  const statusOptions = Array.from( new Set( messages.map( message => message.status ) ) ).map( status => ( { value: status, label: status.charAt( 0 ).toUpperCase() + status.slice( 1 ) } ) );

  const columns: DataTableColumnDef<SmsMessage>[] = [
    {
      id: "status",
      accessorFn: message => message.status,
      filterFn: facetFilter,
      header: ( { column } ) => <DataTableColumnHeader column={ column } title="Status" />,
      cell: ( { row } ) => <Status tone={ statusTone( row.original.status ) } className="capitalize">{ row.original.status }</Status>,
    },
    {
      id: "to",
      accessorFn: message => message.to,
      header: ( { column } ) => <DataTableColumnHeader column={ column } title="To" />,
      meta: { className: "tabular-nums" },
    },
    {
      id: "body",
      accessorFn: message => message.body,
      enableSorting: false,
      header: "Body",
      meta: { className: "w-full max-w-0 min-w-56 truncate" },
      cell: ( { row } ) => <span title={ row.original.body }>{ row.original.body }</span>,
    },
    {
      id: "created",
      accessorFn: message => new Date( message.dateCreated ).getTime(),
      header: ( { column } ) => <DataTableColumnHeader column={ column } title="Created" />,
      meta: { className: "text-muted-foreground" },
      cell: ( { row } ) => format( new Date( row.original.dateCreated ), "MMM d, h:mm a" ),
    },
    {
      id: "actions",
      enableSorting: false,
      header: () => null,
      cell: ( { row } ) => {
        const message = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={ `Actions for SMS to ${ message.to }` }>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={ () => updateStatus( message.sid, "delivered" ) }><Check /> Mark delivered</DropdownMenuItem>
              <DropdownMenuItem onClick={ () => updateStatus( message.sid, "failed" ) }><X /> Mark failed</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={ () => void copyText( message.body, "Message" ) }><Copy /> Copy message</DropdownMenuItem>
              <DropdownMenuItem onClick={ () => void copyText( message.to, "Number" ) }><Copy /> Copy number</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Testing"
        description="Email goes to Mailpit and SMS to a local Twilio mock, so you can run the whole notification flow without spending anything."
        actions={<>
          <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label="Refresh" title="Refresh" onClick={ load } disabled={ loading }>
            { loading ? <Loader2 className="animate-spin" /> : <RefreshCw /> }
          </Button>
          <Button variant="destructive" onClick={ clearMessages } disabled={ clearing }>
            { clearing ? <Loader2 className="animate-spin" /> : <Trash2 /> }
            Clear SMS
          </Button>
        </>}
      />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="space-y-6">
          <Panel icon={ Mail } title="Mailpit" description="Local inbox for test email.">
            <dl className="divide-y text-sm [&>div]:py-3 [&>div:first-child]:pt-0 [&>div:last-child]:pb-0">
              <Fact label="Transport">{emailTransport}</Fact>
              <Fact label="Web UI">
                <a className="inline-flex items-center gap-1.5 text-brand underline-offset-4 hover:underline" href={ mailpitUrl } target="_blank" rel="noreferrer">
                  {mailpitUrl}
                  <ExternalLink className="size-3.5" />
                </a>
              </Fact>
              <Fact label="SMTP">127.0.0.1:1025</Fact>
            </dl>
          </Panel>

          <Panel icon={ MessageSquareText } title="Twilio mock" description={ `Send a test SMS · transport: ${ smsTransport }` }>
              <div className="grid gap-5">
                <label className="grid gap-2 text-sm font-medium">
                  <span>To</span>
                  <Input value={ testTo } onChange={ e => setTestTo( e.target.value ) } placeholder="+17135550123" />
                </label>
                <label className="grid gap-2 text-sm font-medium">
                  <span>From</span>
                  <Input value={ testFrom } onChange={ e => setTestFrom( e.target.value ) } placeholder="+17135550000" />
                </label>
                <label className="grid gap-2 text-sm font-medium">
                  <span>Body</span>
                  <Textarea value={ testBody } onChange={ e => setTestBody( e.target.value ) } rows={ 5 } />
                </label>
                <Button onClick={ sendMessage } disabled={ sending }>
                  { sending ? <Loader2 className="animate-spin" /> : <Send /> }
                  Queue mock SMS
                </Button>
              </div>
          </Panel>
        </div>

        <Panel icon={ Inbox } title="Mock SMS inbox" description="Messages the app sent while SMS is mocked." bodyClassName="px-6 pt-5 pb-6">
          <DataTable
            columns={ columns }
            data={ messages }
            loading={ loading }
            getRowId={ message => message.sid }
            searchText={ message => `${ message.to } ${ message.from } ${ message.body }` }
            searchPlaceholder="Search number or message"
            facets={ [ { columnId: "status", title: "Status", options: statusOptions } ] }
            initialSorting={ [ { id: "created", desc: true } ] }
            noun="messages"
            emptyTitle="No mock SMS yet"
            emptyDescription="Queue a test SMS, or run the notification worker in mock mode."
          />
        </Panel>
      </div>
    </Page>
  );
}
