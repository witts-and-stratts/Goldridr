"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard, CalendarDays, Users, BookOpen,
  ShieldCheck, ChevronRight, LogOut, Mail, Settings,
  TestTube2, CreditCard, TicketPercent, ScanLine, Car,
  ScrollText, FileText, LayoutTemplate, ChartColumnIncreasing,
} from "lucide-react"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { Avatar, AvatarFallback } from "@/components/admin-ui/avatar"
import { useAdmin } from "@/app/admin/context"
import { useRouter } from "next/navigation"
import { Button } from "@/components/admin-ui/button"

const navSections = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", icon: LayoutDashboard, href: "/admin" },
      { label: "Reports", icon: ChartColumnIncreasing, href: "/admin/reports", adminOnly: true },
      { label: "Inbox", icon: Mail, href: "/admin/notifications" },
    ],
  },
  {
    label: "Dispatch",
    items: [
      { label: "Bookings", icon: BookOpen, href: "/admin/bookings" },
      { label: "Calendar", icon: CalendarDays, href: "/admin/calendar" },
      { label: "Scan", icon: ScanLine, href: "/admin/scan" },
    ],
  },
  {
    label: "Billing",
    items: [
      { label: "Payments", icon: CreditCard, href: "/admin/payments", adminOnly: true },
      { label: "Invoices", icon: FileText, href: "/admin/invoices", adminOnly: true },
      { label: "Discounts", icon: TicketPercent, href: "/admin/discounts", adminOnly: true },
    ],
  },
  {
    label: "Fleet",
    items: [
      { label: "Chauffeurs", icon: Users, href: "/admin/chauffeurs", adminOnly: true },
      { label: "Vehicles", icon: Car, href: "/admin/vehicles", adminOnly: true },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Settings", icon: Settings, href: "/admin/settings" },
      { label: "Templates", icon: LayoutTemplate, href: "/admin/templates", adminOnly: true },
      { label: "Logs", icon: ScrollText, href: "/admin/logs", adminOnly: true },
      { label: "Testing", icon: TestTube2, href: "/admin/testing", adminOnly: true, developmentOnly: true },
    ],
  },
]

function initials(name: string) {
  return name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase()
}

function AccountRow( { onSignOut }: { onSignOut: () => void } ) {
  const { session } = useAdmin()
  const isAdmin = session.role === "admin"

  return (
    <div className="flex items-center gap-3 px-1 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:px-0">
      <Avatar>
        <AvatarFallback className="bg-brand-soft text-brand">
          {isAdmin ? <ShieldCheck className="size-4" /> : initials(session.name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
        <p className="truncate text-sm font-medium text-foreground">{session.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          {isAdmin ? "Administrator" : "Chauffeur"}
        </p>
      </div>
      <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={onSignOut} aria-label="Sign out" title="Sign out">
        <LogOut />
      </Button>
    </div>
  )
}

export function AdminSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const router = useRouter()
  const { session } = useAdmin()

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" })
    router.replace("/login")
    router.refresh()
  }

  return (
    <Sidebar {...props}>
      <SidebarHeader>
        <Link href="/admin" aria-label="Goldridr dashboard" className="flex h-12 items-center rounded-lg px-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          {/* Full logo — shown when sidebar is expanded */}
          <Image
            src="/assets/images/goldridr-logo-main.svg"
            alt="Goldridr"
            width={231}
            height={48}
            className="h-7 w-auto object-contain group-data-[collapsible=icon]:hidden dark:invert"
            priority
          />
          {/* Symbol only — shown when sidebar is collapsed to icon rail */}
          <Image
            src="/assets/images/goldridr-symbol.svg"
            alt="Goldridr"
            width={28}
            height={28}
            className="hidden h-7 w-7 object-contain group-data-[collapsible=icon]:block dark:invert"
            priority
          />
        </Link>
      </SidebarHeader>

      {/* Navigation */}
      <SidebarContent className="gap-0">
        {navSections
          .map(section => ({
            ...section,
            items: section.items.filter(item => (!("adminOnly" in item) || session.role === "admin")
              && (!("developmentOnly" in item) || process.env.NODE_ENV === "development")),
          }))
          .filter(section => section.items.length > 0)
          .map(section => (
          <Collapsible
            key={section.label}
            defaultOpen
            className="group/collapsible"
          >
            <SidebarGroup>
              <SidebarGroupLabel
                className="group/label cursor-pointer hover:text-sidebar-accent-foreground"
                render={<CollapsibleTrigger />}
              >
                {section.label}
                <ChevronRight className="ml-auto size-3.5! opacity-0 transition-[rotate,opacity] group-hover/label:opacity-100 group-focus-visible/label:opacity-100 group-not-data-open/collapsible:opacity-100 group-data-open/collapsible:rotate-90" />
              </SidebarGroupLabel>

              <CollapsibleContent>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {section.items.map(item => {
                      const isActive =
                        item.href === "/admin"
                          ? pathname === "/admin"
                          : pathname.startsWith(item.href)
                      return (
                        <SidebarMenuItem key={item.href}>
                          <SidebarMenuButton
                            isActive={isActive}
                            tooltip={item.label}
                            render={<Link href={item.href} />}
                          >
                            <item.icon className="size-4.5! shrink-0" />
                            <span>{item.label}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      )
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </CollapsibleContent>
            </SidebarGroup>
          </Collapsible>
        ))}
      </SidebarContent>

      <SidebarFooter className="pb-4">
        <AccountRow onSignOut={logout} />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
