"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Bell, BellRing, CalendarCheck, CalendarPlus, CheckCheck, CreditCard, Inbox, Mail, MessageSquareText, Plane, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/admin-ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/admin-ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { foregroundNotificationDetails } from "@/lib/notifications/foreground";
import { relativeTime } from "@/app/admin/notifications/utils";
import { cn } from "@/lib/utils";

interface NotificationItem {
  recipientId: number;
  type?: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

function iconFor( type = "" ): LucideIcon {
  if ( type === "booking.created" ) return CalendarPlus;
  if ( type.startsWith( "booking." ) ) return type.includes( "reminder" ) ? BellRing : CalendarCheck;
  if ( type.startsWith( "payment." ) ) return CreditCard;
  if ( type === "message.inbound_email" ) return Mail;
  if ( type.startsWith( "message." ) ) return MessageSquareText;
  if ( type.startsWith( "flight." ) ) return Plane;
  return Bell;
}

function markRead( recipientIds?: number[] ) {
  return fetch( "/api/admin/notifications", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify( { action: "read", ...( recipientIds ? { recipientIds } : {} ) } ),
  } );
}

export function NotificationBell() {
  const router = useRouter();
  const [ items, setItems ] = useState<NotificationItem[]>( [] );
  const [ unreadCount, setUnreadCount ] = useState( 0 );

  useEffect( () => {
    let active = true;
    let stream: EventSource | undefined;
    const seenIds = new Set<number>();
    void fetch( "/api/admin/notifications?limit=5" )
      .then( response => response.json() )
      .then( data => {
        if ( !active || !data.success ) return;
        const notifications = data.notifications as NotificationItem[];
        notifications.forEach( item => seenIds.add( item.recipientId ) );
        setItems( notifications );
        setUnreadCount( data.unreadCount );
        const after = Math.max( 0, ...notifications.map( item => item.recipientId ) );
        stream = new EventSource( `/api/admin/notifications/stream?after=${ after }` );
        stream.addEventListener( "notification", event => {
          const notification = JSON.parse( ( event as MessageEvent ).data ) as NotificationItem;
          if ( seenIds.has( notification.recipientId ) ) return;
          seenIds.add( notification.recipientId );
          setItems( current => [ notification, ...current ].slice( 0, 5 ) );
          setUnreadCount( count => count + ( notification.readAt ? 0 : 1 ) );
          const foreground = foregroundNotificationDetails( notification );
          toast.info( foreground.title, {
            id: foreground.id,
            description: foreground.description,
            duration: 8_000,
            action: {
              label: "View",
              onClick: () => router.push( foreground.href ),
            },
          } );
        } );
      } )
      .catch( () => {} );
    return () => {
      active = false;
      stream?.close();
    };
  }, [ router ] );

  const [ open, setOpen ] = useState( false );

  const openItem = ( item: NotificationItem ) => {
    if ( !item.readAt ) {
      const now = new Date().toISOString();
      setItems( current => current.map( entry => entry.recipientId === item.recipientId ? { ...entry, readAt: now } : entry ) );
      setUnreadCount( count => Math.max( 0, count - 1 ) );
      void markRead( [ item.recipientId ] ).catch( () => {} );
    }
    setOpen( false );
  };

  const markAllRead = () => {
    const now = new Date().toISOString();
    setItems( current => current.map( entry => ( { ...entry, readAt: entry.readAt ?? now } ) ) );
    setUnreadCount( 0 );
    void markRead().catch( () => toast.error( "Couldn't mark the inbox as read" ) );
  };

  return (
    <Popover open={ open } onOpenChange={ setOpen }>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative ml-auto" aria-label={`${ unreadCount } unread inbox items`}>
          <Bell className="size-4" />
          { unreadCount > 0 && (
            <span className="absolute -right-1 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-brand px-1 text-xs font-medium text-brand-foreground">
              { unreadCount > 99 ? "99+" : unreadCount }
            </span>
          ) }
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden p-0">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <p className="font-display text-base">Inbox</p>
            { unreadCount > 0 ? <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand tabular-nums">{ unreadCount } new</span> : null }
          </div>
          { unreadCount > 0 ? (
            <Button variant="ghost" size="sm" className="-mr-2 text-muted-foreground" onClick={ markAllRead }>
              <CheckCheck />Mark all read
            </Button>
          ) : null }
        </div>

        { items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-muted-foreground">
            <Inbox className="size-6" aria-hidden />
            You&apos;re all caught up.
          </div>
        ) : (
          <ScrollArea className="min-h-0 [&>[data-slot=scroll-area-viewport]]:max-h-96">
            <ul className="divide-y">
              { items.map( item => {
                const Icon = iconFor( item.type );
                const unread = !item.readAt;
                return (
                  <li key={ item.recipientId }>
                    <Link
                      href={ foregroundNotificationDetails( item ).href }
                      onClick={ () => openItem( item ) }
                      className="flex gap-3 px-4 py-3 transition-colors hover:bg-foreground/[0.04] focus-visible:bg-foreground/[0.05] focus-visible:outline-none"
                    >
                      <span className={ cn( "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full", unread ? "bg-brand-soft text-brand" : "bg-foreground/[0.06] text-muted-foreground" ) }>
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className={ cn( "truncate text-sm", unread ? "font-medium text-foreground" : "text-foreground/80" ) }>{ item.title }</span>
                          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{ relativeTime( item.createdAt ) }</span>
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-sm leading-5 text-muted-foreground">{ item.body }</span>
                      </span>
                      { unread ? <span className="mt-2 size-2 shrink-0 rounded-full bg-brand" aria-label="Unread" /> : null }
                    </Link>
                  </li>
                );
              } ) }
            </ul>
          </ScrollArea>
        ) }

        <Link
          href="/admin/notifications"
          onClick={ () => setOpen( false ) }
          className="flex items-center justify-center gap-1.5 border-t px-4 py-3 text-sm text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground"
        >
          View all in inbox<ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </PopoverContent>
    </Popover>
  );
}
