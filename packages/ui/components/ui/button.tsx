"use client"

import * as React from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { type VariantProps } from "class-variance-authority"

import { cn } from "../../lib/utils"
import { buttonVariants } from "./button-variants"

type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /**
     * Give the single child element (e.g. a `next/link`) the button styles
     * instead of wrapping it. The child is cloned, not rendered through
     * base-ui, which would add role="button" and announce a link as a button.
     */
    asChild?: boolean
  }

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size, className }))

  if (asChild && React.isValidElement(children)) {
    const child = children as React.ReactElement<{ className?: string }>
    return React.cloneElement(child, {
      ...(props as Record<string, unknown>),
      "data-slot": "button",
      "data-size": size,
      className: cn(classes, child.props.className),
    } as Record<string, unknown>)
  }

  return (
    <ButtonPrimitive data-slot="button" data-size={size} className={classes} {...props}>
      {children}
    </ButtonPrimitive>
  )
}

export { Button }
export type { ButtonProps }
