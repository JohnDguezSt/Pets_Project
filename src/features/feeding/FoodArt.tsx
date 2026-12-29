import type { Harmful } from "@/domain/feeding/harmful";

const bone = "M18 26C12 18 2 26 9 32C2 38 12 46 18 38H46C52 46 62 38 55 32C62 26 52 18 46 26Z";

/** Dibujos provisionales de alimentos: se cambian uno por uno por sus imágenes 3D. */
const art: Record<Harmful, React.ReactNode> = {
  chocolate: (
    <g transform="rotate(-12 32 32)">
      <rect x="15" y="10" width="34" height="44" rx="6" fill="#6b4531" />
      {[15, 27, 39].map((y) => [20, 34].map((x) => <rect key={`${x}${y}`} x={x} y={y} width="11" height="9" rx="2.5" fill="#8a5c42" />))}
    </g>
  ),
  grapes: (
    <>
      <path d="M33 18C32 12 35 8 39 7" stroke="#7a5a3c" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <path d="M34 15C40 8 50 10 52 17C45 21 38 20 34 15Z" fill="#7f9d63" />
      {[[22, 24], [33, 23], [44, 25], [27, 34], [39, 34], [33, 45]].map(([x, y]) => (
        <g key={`${x}${y}`}>
          <circle cx={x} cy={y} r="7.5" fill="#77538f" />
          <circle cx={x! - 2.5} cy={y! - 2.5} r="2" fill="#fff" opacity="0.4" />
        </g>
      ))}
    </>
  ),
  onion: (
    <>
      <path d="M31 8C30 18 12 22 12 38C12 49 21 55 32 55S52 49 52 38C52 22 34 18 33 8Z" fill="#a8628a" />
      <path d="M32 16C24 26 22 40 27 54M32 16C40 26 42 40 37 54" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.45" />
      <path d="M28 56L27 60M32 56V61M36 56L37 60" stroke="#8a7355" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  xylitol: (
    <>
      <path d="M6 20L18 27V37L6 44C9 36 9 28 6 20ZM58 20L46 27V37L58 44C55 36 55 28 58 20Z" fill="#4f9aa0" />
      <rect x="15" y="21" width="34" height="22" rx="11" fill="#7cc3c4" />
      <path d="M26 23C22 29 22 35 26 41M37 23C33 29 33 35 37 41" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.75" />
    </>
  ),
  macadamia: (
    <>
      <circle cx="25" cy="27" r="16" fill="#8d6242" />
      <path d="M14 22C18 14 28 12 34 17" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.3" />
      <circle cx="41" cy="41" r="14" fill="#8d6242" />
      <circle cx="41" cy="41" r="10" fill="#f0dfbd" />
    </>
  ),
  alcohol: (
    <>
      <path d="M44 25H50C56 25 56 43 50 43H44" stroke="#c9d3d8" strokeWidth="5" fill="none" />
      <rect x="14" y="17" width="31" height="39" rx="6" fill="#e2a93f" />
      <path d="M22 28V47M30 28V47M38 28V47" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
      <path d="M12 20C10 12 18 8 22 12C25 6 34 6 37 12C43 9 49 14 46 20C44 25 14 25 12 20Z" fill="#fbf4e4" />
    </>
  ),
  dough: (
    <>
      <path d="M8 46C8 28 20 18 32 18S56 28 56 46C56 52 8 52 8 46Z" fill="#ecd3a4" />
      <path d="M20 32C24 26 29 24 34 24M40 28C44 31 47 35 48 39" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.7" />
      <path d="M8 46C20 50 44 50 56 46C56 52 8 52 8 46Z" fill="#d0ad73" />
    </>
  ),
  avocado: (
    <>
      <path d="M32 6C22 6 21 18 16 27C9 40 17 58 32 58S55 40 48 27C43 18 42 6 32 6Z" fill="#56733f" />
      <path d="M32 11C25 11 25 21 21 29C15 41 21 53 32 53S49 41 43 29C39 21 39 11 32 11Z" fill="#d7dd94" />
      <circle cx="32" cy="40" r="9" fill="#875a3b" />
      <circle cx="29" cy="37" r="2.5" fill="#fff" opacity="0.4" />
    </>
  ),
  potato: (
    <>
      <path d="M12 38C8 26 20 14 34 13S56 22 54 35S42 53 29 53S14 47 12 38Z" fill="#c69a63" />
      {[[25, 28], [41, 25], [33, 41], [45, 39], [21, 40]].map(([x, y]) => (
        <ellipse key={`${x}${y}`} cx={x} cy={y} rx="2.6" ry="1.8" fill="#94693c" />
      ))}
    </>
  ),
  cookedBones: (
    <>
      <path transform="rotate(-35 32 32)" d={bone} fill="#c98f55" stroke="#8f5d30" strokeWidth="2" strokeLinejoin="round" />
      <path d="M27 27L32 31L30 35L37 38" stroke="#7a4c25" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  rawBones: (
    <>
      <path transform="rotate(-35 32 32)" d={bone} fill="#f3e6cb" stroke="#cdb588" strokeWidth="2" strokeLinejoin="round" />
      <path transform="rotate(-35 32 32)" d="M23 25C28 21 36 21 41 25C44 29 44 35 41 39C36 43 28 43 23 39C20 35 20 29 23 25Z" fill="#cf7a72" />
      <path transform="rotate(-35 32 32)" d="M27 29Q32 33 37 29" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.5" />
    </>
  ),
  driedFeet: (
    <>
      <path d="M33 8V34M33 34L16 48M33 34L32 55M33 34L49 47M33 32L45 28" stroke="#c98a35" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M30 15H36M30 21H36M30 27H36" stroke="#94601d" strokeWidth="2" strokeLinecap="round" />
      <path d="M15 49L12 53M32 57V61M50 48L54 52M47 27L51 25" stroke="#5f4426" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  milk: (
    <>
      <path d="M18 24L25 10H41L48 24V52C48 55 46 57 43 57H23C20 57 18 55 18 52Z" fill="#fff" stroke="#c3cfd8" strokeWidth="2" strokeLinejoin="round" />
      <path d="M18 34H48V46H18Z" fill="#7fa8c9" />
      <path d="M18 24H48" stroke="#c3cfd8" strokeWidth="2" />
    </>
  ),
  citrus: (
    <>
      <circle cx="32" cy="33" r="23" fill="#e8983e" />
      <circle cx="32" cy="33" r="18.5" fill="#fbe6bd" />
      {[0, 60, 120, 180, 240, 300].map((turn) => (
        <path key={turn} transform={`rotate(${turn} 32 33)`} d="M32 30L25.5 19C29 16.5 35 16.5 38.5 19Z" fill="#f0ab52" />
      ))}
    </>
  ),
  nuts: (
    <>
      <path d="M22 12C32 16 36 30 28 42C16 40 10 26 22 12Z" fill="#b27a4a" />
      <path d="M42 22C52 28 54 42 44 53C33 49 31 34 42 22Z" fill="#9a6539" />
      <path d="M22 19C24 26 25 32 25 37M42 30C44 36 44 42 43 47" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.4" />
    </>
  ),
  salt: (
    <>
      <path d="M20 24H44L48 52C48 56 46 58 43 58H21C18 58 16 56 16 52Z" fill="#dfe7ec" />
      <path d="M18 38H46L48 52C48 56 46 58 43 58H21C18 58 16 56 16 52Z" fill="#fff" />
      <path d="M20 24C20 4 44 4 44 24Z" fill="#8d9aa5" />
      <path d="M27 17H27.1M32 13H32.1M37 17H37.1" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
};

export function FoodArt({ item, className }: { item: Harmful; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      {art[item]}
    </svg>
  );
}
