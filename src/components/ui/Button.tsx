"use client";

import * as React from "react";
import { cn } from "@/lib/utils/cn";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    const variants = {
      primary:
        "bg-[#1d1d1f] text-white shadow-sm shadow-black/10 hover:bg-black focus-visible:ring-[#7b7b80]",
      secondary:
        "bg-[#f0f0f2] text-[#1d1d1f] shadow-sm hover:bg-[#e6e6e9] focus-visible:ring-[#a4a4aa]",
      outline:
        "border border-[#dedee3] bg-white/80 text-[#333336] hover:border-[#c8c8ce] hover:bg-white focus-visible:ring-[#a4a4aa]",
      ghost: "text-[#646469] hover:bg-black/[0.045] hover:text-[#1d1d1f]",
      danger:
        "bg-rose-600 text-white shadow-sm hover:bg-rose-700 focus-visible:ring-rose-500",
    };

    const sizes = {
      sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
      md: "h-10 px-4 text-sm rounded-xl gap-2",
      lg: "h-11 px-5 text-base rounded-xl gap-2",
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {loading && (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
