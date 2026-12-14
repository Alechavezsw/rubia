import type { ReactNode } from 'react'

/** Dibujos del contador de cafés: formas planas con los mismos colores que las tazas. */

const TINTA = '#2b120a'
const CAFE = '#5f2d14'
const TOSTADO = '#c4611a'
const DORADO = '#e8892b'
const CREMA = '#ffe3b0'
const BLANCO = '#ffffff'

const linea = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const

const DIBUJOS = {
  pocillo: (
    <>
      <path d="M45 30h5a8 8 0 0 1 0 16h-7" stroke={BLANCO} strokeWidth="5" {...linea} />
      <path d="M11 25h36v13a16 16 0 0 1-16 16h-4a16 16 0 0 1-16-16z" fill={BLANCO} />
      <path d="M11 25h36v6H11z" fill={CAFE} />
      <rect x="6" y="55" width="46" height="5" rx="2.5" fill={TINTA} />
      <g className="cafes-vapor" stroke={TINTA} strokeWidth="3.5" {...linea}>
        <path d="M22 18c-4-4 4-7 0-12" />
        <path d="M35 18c-4-4 4-7 0-12" />
      </g>
    </>
  ),
  granos: (
    <>
      <g transform="rotate(-32 23 27)">
        <ellipse cx="23" cy="27" rx="14" ry="20" fill={CAFE} />
        <path d="M23 9c-7 12 7 24 0 36" stroke={CREMA} strokeWidth="3.5" {...linea} />
      </g>
      <g transform="rotate(38 45 43)">
        <ellipse cx="45" cy="43" rx="11" ry="16" fill={TINTA} />
        <path d="M45 29c-5 9 5 19 0 28" stroke={CREMA} strokeWidth="3" {...linea} />
      </g>
    </>
  ),
  cafetera: (
    <>
      <path d="M44 19h8c4 0 5 3 4 7l-3 11" stroke={TINTA} strokeWidth="5.5" {...linea} />
      <circle cx="30" cy="7" r="4" fill={TINTA} />
      <path d="M19 11h22l4 5H15z" fill={CAFE} />
      <path d="M9 16h36l-5 18H19z" fill={BLANCO} />
      <rect x="17" y="33" width="26" height="6" rx="2" fill={TINTA} />
      <path d="M19 39h22l6 21H13z" fill={BLANCO} />
      <path d="M26 45l-3 11" stroke={CREMA} strokeWidth="4" {...linea} />
    </>
  ),
  paraLlevar: (
    <>
      <path d="M15 19h34l-4 38a4 4 0 0 1-4 3H23a4 4 0 0 1-4-3z" fill={BLANCO} />
      <path d="M16.5 29h31l-2 18h-27z" fill={CAFE} />
      <circle cx="32" cy="38" r="5.5" fill={CREMA} />
      <path d="M18 6h28l2 7H16z" fill={TINTA} />
      <rect x="11" y="12" width="42" height="8" rx="4" fill={TINTA} />
    </>
  ),
  cortado: (
    <>
      <path d="M14 8h36l-5 48a4 4 0 0 1-4 4H23a4 4 0 0 1-4-4z" fill={BLANCO} />
      <path d="M18.5 15h27l-1 10h-25z" fill={CREMA} />
      <path d="M19.5 25h25l-1 11h-23z" fill={TOSTADO} />
      <path d="M20.5 36h23l-1.6 19H22.1z" fill={CAFE} />
    </>
  ),
  capuchino: (
    <>
      <path d="M50 31h3a7 7 0 0 1 0 14h-6" stroke={BLANCO} strokeWidth="5" {...linea} />
      <path d="M6 26c0-7 5-9 9-8 2-7 12-8 15-3 5-5 14-2 14 4 5-1 8 3 8 7z" fill={CREMA} />
      <path d="M6 25h46v5c0 14-9 23-20 23h-6C15 53 6 44 6 30z" fill={TOSTADO} />
      <path d="M29 45l-7-7a4.6 4.6 0 0 1 7-6 4.6 4.6 0 0 1 7 6z" fill={CREMA} />
      <path d="M19 15h.1M28 18h.1M37 16h.1" stroke={CAFE} strokeWidth="3.5" {...linea} />
      <rect x="4" y="55" width="50" height="5" rx="2.5" fill={TINTA} />
    </>
  ),
  latte: (
    <>
      <path d="M44 22h6a6 6 0 0 1 6 6v7a8 8 0 0 1-8 8h-5" stroke={BLANCO} strokeWidth="4.5" {...linea} />
      <path d="M13 6h34l-4 50a4 4 0 0 1-4 4H21a4 4 0 0 1-4-4z" fill={BLANCO} />
      <path d="M17.4 12h25.2l-.8 10H18.2z" fill={CREMA} />
      <path d="M18.2 22h23.6l-.8 11H19z" fill={CAFE} />
      <path d="M19 33h22l-1.7 22H20.7z" fill={DORADO} />
    </>
  ),
  frio: (
    <>
      <path d="M33 20L39 3h9" stroke={TINTA} strokeWidth="4.5" {...linea} />
      <path d="M13 14h38l-5 42a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4z" fill={BLANCO} />
      <path d="M17.8 21h28.4l-4 34H21.8z" fill={CAFE} />
      <rect x="22" y="24" width="11" height="11" rx="2.5" fill={CREMA} transform="rotate(-12 27 29)" />
      <rect x="32" y="33" width="10" height="10" rx="2.5" fill={CREMA} transform="rotate(14 37 38)" />
    </>
  ),
  jarro: (
    <>
      <path d="M45 24h4a8 8 0 0 1 8 8v4a8 8 0 0 1-8 8h-4" stroke={CAFE} strokeWidth="5.5" {...linea} />
      <path d="M9 15h37v37a8 8 0 0 1-8 8H17a8 8 0 0 1-8-8z" fill={CAFE} />
      <rect x="9" y="12" width="37" height="8" rx="4" fill={TINTA} />
      <path d="M27.5 49l-9-9a6 6 0 0 1 9-8 6 6 0 0 1 9 8z" fill={CREMA} />
      <g className="cafes-vapor" stroke={TINTA} strokeWidth="3" {...linea}>
        <path d="M22 8c-2-2 2-4 0-6" />
        <path d="M33 8c-2-2 2-4 0-6" />
      </g>
    </>
  ),
  prensa: (
    <>
      <path d="M45 23h5a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6h-5" stroke={TINTA} strokeWidth="5" {...linea} />
      <path d="M28 14V6" stroke={TINTA} strokeWidth="4" {...linea} />
      <circle cx="28" cy="5" r="4.5" fill={TINTA} />
      <rect x="10" y="18" width="36" height="39" rx="3" fill={BLANCO} />
      <rect x="14" y="31" width="28" height="23" rx="1.5" fill={CAFE} />
      <path d="M28 18v13" stroke={TINTA} strokeWidth="3" {...linea} />
      <path d="M8 19c0-5 4-7 8-7h24c4 0 8 2 8 7z" fill={TINTA} />
      <rect x="8" y="55" width="40" height="5" rx="2.5" fill={TINTA} />
    </>
  )
} satisfies Record<string, ReactNode>

export type NombreIcono = keyof typeof DIBUJOS
const NOMBRES = Object.keys(DIBUJOS) as NombreIcono[]

/** Cada empleado tiene siempre el mismo dibujo. */
export const iconoDeEmpleado = (id: number): NombreIcono => NOMBRES[id % NOMBRES.length]

export function IconoCafe({ nombre, className = '' }: { nombre: NombreIcono; className?: string }) {
  return (
    <svg className={`cafes-icono ${className}`} viewBox="0 0 64 64" aria-hidden="true">
      {DIBUJOS[nombre]}
    </svg>
  )
}
