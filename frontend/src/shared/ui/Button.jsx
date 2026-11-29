import { Link } from "react-router";
import { cn } from "@/shared/lib/cn";

export default function Button({
  to,
  href,
  variant = "default",
  size = "md",
  wide = false,
  isSquare = false,
  type = "button",
  className,
  children,
  ...props
}) {
  const classes = cn(
    "btn",
    variant !== "default" && `btn--${variant}`,
    size !== "md" && `btn--${size}`,
    wide && "btn--wide",
    isSquare && "btn--square",
    className
  );

  if (to !== undefined) {
    return <Link className={classes} to={to} {...props}>{children}</Link>;
  }

  if (href !== undefined) {
    return <a className={classes} href={href} {...props}>{children}</a>;
  }

  return <button className={classes} type={type} {...props}>{children}</button>;
}
