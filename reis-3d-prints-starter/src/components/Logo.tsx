import React from 'react'

interface LogoProps {
  className?: string
  showSubtext?: boolean
}

export const Logo: React.FC<LogoProps> = ({ className = 'h-10', showSubtext = false }) => {
  return (
    <div className="inline-flex items-center gap-3 select-none">
      <svg
        viewBox="0 0 280 110"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-label="R3DP Reis 3D Prints"
      >
        {/* Top rails + print head above P */}
        <rect x="14" y="8" width="252" height="4" rx="2" fill="currentColor" />
        <rect x="14" y="17" width="252" height="4" rx="2" fill="currentColor" />
        <g transform="translate(200, 2)">
          <rect x="0" y="0" width="28" height="22" rx="4" fill="currentColor" />
          <path d="M9 22L14 31L19 22H9Z" fill="currentColor" />
        </g>

        {/* R */}
        <g fill="currentColor">
          <rect x="16" y="30" width="54" height="4" rx="1.5" />
          <rect x="16" y="37" width="54" height="4" rx="1.5" />
          <rect x="16" y="44" width="54" height="4" rx="1.5" />
          <rect x="16" y="51" width="54" height="4" rx="1.5" />
          <rect x="16" y="58" width="46" height="4" rx="1.5" />
          <rect x="16" y="65" width="42" height="4" rx="1.5" />
          <rect x="16" y="72" width="54" height="4" rx="1.5" />
          <rect x="16" y="79" width="54" height="4" rx="1.5" />
          <rect x="16" y="86" width="54" height="4" rx="1.5" />
          <rect x="16" y="30" width="9" height="60" rx="1.5" />
          <rect x="61" y="30" width="9" height="25" rx="1.5" />
          <polygon points="48,62 60,62 72,90 61,90" />
        </g>

        {/* 3 */}
        <g fill="currentColor">
          <rect x="84" y="30" width="52" height="4" rx="1.5" />
          <rect x="84" y="37" width="52" height="4" rx="1.5" />
          <rect x="84" y="44" width="52" height="4" rx="1.5" />
          <rect x="84" y="51" width="52" height="4" rx="1.5" />
          <rect x="98" y="58" width="38" height="4" rx="1.5" />
          <rect x="84" y="65" width="52" height="4" rx="1.5" />
          <rect x="84" y="72" width="52" height="4" rx="1.5" />
          <rect x="84" y="79" width="52" height="4" rx="1.5" />
          <rect x="84" y="86" width="52" height="4" rx="1.5" />
          <rect x="127" y="30" width="9" height="60" rx="1.5" />
        </g>

        {/* D */}
        <g fill="currentColor">
          <rect x="150" y="30" width="46" height="4" rx="1.5" />
          <rect x="150" y="37" width="52" height="4" rx="1.5" />
          <rect x="150" y="44" width="54" height="4" rx="1.5" />
          <rect x="150" y="51" width="54" height="4" rx="1.5" />
          <rect x="150" y="58" width="54" height="4" rx="1.5" />
          <rect x="150" y="65" width="54" height="4" rx="1.5" />
          <rect x="150" y="72" width="54" height="4" rx="1.5" />
          <rect x="150" y="79" width="52" height="4" rx="1.5" />
          <rect x="150" y="86" width="46" height="4" rx="1.5" />
          <rect x="150" y="30" width="9" height="60" rx="1.5" />
          <rect x="195" y="37" width="9" height="46" rx="3" />
        </g>

        {/* P */}
        <g fill="currentColor">
          <rect x="218" y="30" width="48" height="4" rx="1.5" />
          <rect x="218" y="37" width="48" height="4" rx="1.5" />
          <rect x="218" y="44" width="48" height="4" rx="1.5" />
          <rect x="218" y="51" width="48" height="4" rx="1.5" />
          <rect x="218" y="58" width="48" height="4" rx="1.5" />
          <rect x="218" y="65" width="24" height="4" rx="1.5" />
          <rect x="218" y="72" width="24" height="4" rx="1.5" />
          <rect x="218" y="79" width="24" height="4" rx="1.5" />
          <rect x="218" y="86" width="24" height="4" rx="1.5" />
          <rect x="218" y="30" width="9" height="60" rx="1.5" />
          <rect x="257" y="30" width="9" height="32" rx="1.5" />
        </g>

        {/* Bottom rails */}
        <rect x="14" y="96" width="252" height="4" rx="2" fill="currentColor" />
        <rect x="14" y="104" width="252" height="4" rx="2" fill="currentColor" />
      </svg>

      {showSubtext && (
        <div className="leading-tight">
          <div className="font-display text-sm font-extrabold tracking-tight text-slate-900">
            REIS <span className="text-amber-600">3D</span>PRINTS
          </div>
          <div className="text-[11px] font-medium text-slate-500">@reis3dprints</div>
        </div>
      )}
    </div>
  )
}
