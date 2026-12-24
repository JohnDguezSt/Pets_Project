import { copyData } from "@/features/account/copy/data";
import { getMyAccount } from "@/server/account";
import { getMyTimeZone } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import { listMyFiles, readMyData } from "@/server/copy";
import { PHOTO_BUCKET } from "@/server/photos";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

/** Los datos de la persona de la sesión; con ellos su dispositivo arma la copia (Tus datos). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401, headers });
  const [data, account, timeZone, files] = await Promise.all([
    readMyData(),
    getMyAccount(user.id),
    getMyTimeZone(user.id),
    listMyFiles(),
  ]);
  const stored = new Set(files.filter((file) => file.bucket === PHOTO_BUCKET).map((file) => file.path));
  const person = { name: account?.display_name ?? null, email: user.email, timeZone };
  return Response.json(
    copyData(data, person, (photoPath) => stored.has(`${photoPath}/original.webp`), new Date()),
    { headers },
  );
}
