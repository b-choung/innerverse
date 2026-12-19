"use client";

import { Dialog } from "radix-ui";
import { Button } from "@/components/ui/button";
import { NAV_ITEMS } from "./nav-items";
import { NavLink } from "./nav-link";

export function MobileMenu() {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button variant="outline" size="icon" className="md:hidden" aria-label="메뉴 열기">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" stroke="currentColor" strokeWidth="1.5">
            <path d="M3 8h18M3 16h18" />
          </svg>
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-foreground/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 flex w-72 max-w-full flex-col gap-6 border-l border-border bg-background p-5"
        >
          <div className="flex items-center justify-between">
            <Dialog.Title className="font-display text-section">Menu</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="outline" size="icon" aria-label="메뉴 닫기">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" stroke="currentColor" strokeWidth="1.5">
                  <path d="M5 5l14 14M19 5L5 19" />
                </svg>
              </Button>
            </Dialog.Close>
          </div>
          <nav aria-label="모바일 탐색">
            <ul className="divide-y divide-border border-y border-border">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <Dialog.Close asChild>
                    <NavLink href={item.href} className="flex w-full py-2">
                      {item.label}
                    </NavLink>
                  </Dialog.Close>
                </li>
              ))}
            </ul>
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
