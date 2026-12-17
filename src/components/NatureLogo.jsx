import React from 'react'

/**
 * 네이처요양병원 공식 BI 3x3 심볼 (디자인 매뉴얼 p.3, p.5, p.7, p.11 준수)
 * - Decent gray #404040 / Sunshine yellow #F2D79D / Natural green #A2BB9C / Healing mint #B1D6C2
 * - 금지규정 준수: 그라데이션, 그림자, 비율 변형 없음
 */
export const NatureSymbol = ({ size = 48, decorative = true }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 90 90"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="nature-symbol"
    aria-hidden={decorative ? 'true' : undefined}
    role={decorative ? undefined : 'img'}
    aria-label={decorative ? undefined : '네이처요양병원 심볼'}
  >
    {/* Row 1: N  Λ  Sun(#F2D79D) */}
    <path d="M9 24V7.5L21 24V7.5" stroke="#404040" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M38 24L45 7.5L52 24" stroke="#404040" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="74" cy="16" r="8.5" fill="#F2D79D" />

    {/* Row 2: Mountain(#A2BB9C)  T  U */}
    <path d="M6.5 53C6.5 53 11.2 38.5 15 38.5C18.8 38.5 23.5 53 23.5 53C23.5 54 22.8 54.5 21.6 54.5H8.4C7.2 54.5 6.5 54 6.5 53Z" fill="#A2BB9C" />
    <path d="M37.5 38.5H52.5M45 38.5V54.5" stroke="#404040" strokeWidth="2.3" strokeLinecap="round" />
    <path d="M67 38.5V48.5C67 52.1 70 54.8 74 54.8C78 54.8 81 52.1 81 48.5V38.5" stroke="#404040" strokeWidth="2.3" strokeLinecap="round" />

    {/* Row 3: R  Medical Clover(#B1D6C2)  E */}
    <path d="M9.5 83V67H16.5C19.3 67 21 68.5 21 71C21 73.4 19.3 74.9 16.5 74.9H9.5M16.2 74.9L21.3 83" stroke="#404040" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    <g fill="#B1D6C2">
      <circle cx="45" cy="70.2" r="4.5" />
      <circle cx="45" cy="79.8" r="4.5" />
      <circle cx="40.2" cy="75" r="4.5" />
      <circle cx="49.8" cy="75" r="4.5" />
      <rect x="41.5" y="71.5" width="7" height="7" />
    </g>
    <path d="M80.5 67H68.5V83H80.5M68.5 75H78.5" stroke="#404040" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const NatureLogo = ({ variant = 'horizontal', size = 44 }) => (
  <div className={`nature-brand-lockup nature-brand-lockup--${variant}`}>
    <NatureSymbol size={size} decorative={true} />
    <div className="nature-brand-wordmark">
      <span className="nature-brand-ko">네이처요양병원</span>
      <span className="nature-brand-en">NATURE HOSPITAL</span>
    </div>
  </div>
)

export default NatureLogo
