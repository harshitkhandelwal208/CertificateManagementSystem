"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronDown, LogOut } from "lucide-react"
import { toast } from "sonner"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { getInitials, readStoredUser, type AppUser } from "@/lib/session"
import { logout } from "@/lib/auth"

export function UserMenu({ showName = false }: { showName?: boolean }) {
  const router = useRouter()
  const [user, setUser] = useState<AppUser | null>(null)

  useEffect(() => {
    setUser(readStoredUser())
  }, [])

  async function handleLogout() {
    try {
      await logout()
      setUser(null)
      router.replace("/login")
    } catch {
      toast.error("Could not sign out. Try again.")
    }
  }

  const displayName = user?.name ?? "User"
  const displayEmail = user?.email ?? ""
  const initials = getInitials(displayName)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Account menu" className="flex min-h-11 items-center gap-2 rounded-lg px-1.5 text-sm font-bold hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
        <Avatar className="size-8">
          <AvatarFallback className="bg-primary/15 font-semibold text-primary">{initials}</AvatarFallback>
        </Avatar>
        {showName && <><span>{displayName}</span><ChevronDown className="size-3.5 text-muted-foreground" aria-hidden="true" /></>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="staff-theme w-auto min-w-48 px-2 py-2">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <p className="text-sm font-bold text-foreground">{displayName}</p>
            {displayEmail && <p className="break-all text-xs text-muted-foreground">{displayEmail}</p>}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleLogout}>
          <LogOut data-icon="inline-start" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
