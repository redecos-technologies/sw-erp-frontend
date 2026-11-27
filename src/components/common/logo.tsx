export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="6" className="fill-sidebar" />
      <rect x="7" y="7" width="8" height="8" rx="1.5" className="fill-primary" />
      <rect x="17" y="7" width="8" height="8" rx="1.5" className="fill-sidebar-foreground" />
      <rect x="7" y="17" width="8" height="8" rx="1.5" className="fill-sidebar-foreground" />
      <rect x="17" y="17" width="8" height="8" rx="1.5" className="fill-teal" />
    </svg>
  );
}
