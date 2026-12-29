/**
 * Pide al navegador que olvide las fotos que guardó: sus direcciones se
 * conservan 30 días para no descargarlas en cada pantalla (ver src/app/fotos).
 */
export function GET() {
  return new Response("", { headers: { "Clear-Site-Data": '"cache"', "Cache-Control": "no-store" } });
}
