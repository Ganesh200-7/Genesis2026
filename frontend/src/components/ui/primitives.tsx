import React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-white/10 bg-[#111827]/90 backdrop-blur-sm p-5 shadow-lg shadow-black/20 transition-colors",
        className
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  variant = "default",
}: {
  children: React.ReactNode;
  variant?: "default" | "verified" | "demo" | "warning" | "danger" | "teal";
}) {
  const styles: Record<string, string> = {
    default: "bg-slate-800/80 text-slate-300 border-white/10",
    verified: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    demo: "bg-amber-500/15 text-amber-300 border-amber-500/30 font-semibold",
    warning: "bg-orange-500/15 text-orange-300 border-orange-500/30",
    danger: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    teal: "bg-teal-500/15 text-teal-300 border-teal-500/30",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[variant]
      )}
    >
      {children}
    </span>
  );
}

export function verificationBadgeVariant(
  status: string,
  isDemo?: boolean
): "demo" | "verified" | "warning" | "default" {
  if (isDemo || status === "DEMO DATA") return "demo";
  if (status === "Verified") return "verified";
  if (status === "Partial" || status === "Verification Pending") return "warning";
  return "default";
}

export function Button({
  children,
  variant = "primary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "teal" | "danger" | "ghost";
}) {
  const styles: Record<string, string> = {
    primary:
      "bg-[#1f8cf9] text-white hover:bg-[#3396fa] shadow-sm shadow-blue-500/20 disabled:opacity-40",
    teal: "bg-teal-600 text-white hover:bg-teal-500 shadow-sm shadow-teal-500/20 disabled:opacity-40",
    secondary:
      "bg-[#161f33] text-slate-200 border border-white/15 hover:bg-[#1e2942] disabled:opacity-40",
    danger: "bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-40",
    ghost: "text-slate-300 hover:bg-white/5",
  };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all cursor-pointer disabled:cursor-not-allowed",
        styles[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
