import "server-only";
import { createSupabaseServerClient } from "./supabase";

/** Vueltas de borrado: la API lista de 1000 en 1000. */
const MAX_ROUNDS = 50;

/**
 * `password`: no es la contraseña. `shared`: un animal tiene a otra persona.
 * `files`: quedaron archivos; se puede repetir. `failed`: cualquier otra cosa.
 */
export type DeletionProblem = "password" | "shared" | "files" | "failed";

const problemOf = (code: string): DeletionProblem =>
  code === "55000" ? "shared" : code === "PT409" ? "files" : "failed";

/**
 * Elimina para siempre la cuenta de la sesión. La contraseña abre una sesión
 * recién comprobada, que la base exige; primero se comprueba que se puede,
 * luego se borran los archivos y al final los datos. Si algo falla a la mitad,
 * repetirlo continúa donde se quedó.
 */
export async function deleteMyAccount(email: string, password: string): Promise<DeletionProblem | null> {
  const supabase = await createSupabaseServerClient();
  const { error: wrong } = await supabase.auth.signInWithPassword({ email, password });
  if (wrong) return wrong.code === "invalid_credentials" ? "password" : "failed";

  const { error: blocked } = await supabase.rpc("check_my_account_deletion");
  if (blocked) return problemOf(blocked.code);

  for (let round = 0; ; round += 1) {
    const { data, error } = await supabase.rpc("my_storage_files");
    if (error || round === MAX_ROUNDS) return "files";
    if (data.length === 0) break;
    for (const [bucket, files] of Map.groupBy(data, (file) => file.bucket)) {
      const { data: removed, error: failed } = await supabase.storage.from(bucket).remove(files.map((file) => file.path));
      if (failed || removed.length === 0) return "files";
    }
  }

  const { error } = await supabase.rpc("delete_my_account");
  if (error) return problemOf(error.code);
  // La sesión ya no existe en el servidor: esto borra sus cookies.
  await supabase.auth.signOut({ scope: "local" });
  return null;
}
