"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function NavLink({ className, href, ...props }: ComponentProps<typeof Link>) {
  const current = usePathname() === href;

  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn("inline-flex min-h-11 items-center underline-offset-8 hover:underline aria-[current=page]:underline", className)}
      {...props}
    />
  );
}
