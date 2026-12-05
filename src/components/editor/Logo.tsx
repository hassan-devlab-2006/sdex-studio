export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" aria-hidden="true"><defs>
<linearGradient id="sdx-a" gradientUnits="userSpaceOnUse" x1="50" y1="36" x2="140" y2="160"><stop offset="0" stopColor="var(--text-primary)"/><stop offset=".5" stopColor="#b4b4bc"/><stop offset="1" stopColor="#55555d"/></linearGradient>
<linearGradient id="sdx-b" gradientUnits="userSpaceOnUse" x1="152" y1="40" x2="62" y2="168"><stop offset="0" stopColor="#4a4a52"/><stop offset=".5" stopColor="#a6a6ae"/><stop offset="1" stopColor="#eeeef2"/></linearGradient>
</defs>
<path d="M150 40 L62 160" stroke="#08080b" strokeWidth="30" strokeLinecap="butt" fill="none" transform="translate(7 5)"/>
<path d="M150 40 L62 160" stroke="url(#sdx-b)" strokeWidth="25" strokeLinecap="butt" fill="none" transform="translate(7 5)"/>
<path d="M50 36 L140 160" stroke="#08080b" strokeWidth="30" strokeLinecap="butt" fill="none"/>
<path d="M50 36 L140 160" stroke="url(#sdx-a)" strokeWidth="25" strokeLinecap="butt" fill="none"/>
</svg>
  );
}

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark size={size} />
      <span className="text-[17px] font-extrabold text-[var(--text-primary)] leading-none tracking-[0.04em]">SDEX<span className="ml-1 font-light tracking-[0.02em] text-[var(--text-secondary)]">Studio</span></span>
    </span>
  );
}
