import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { signOut } from "@/features/auth/actions";
import { getMessages } from "@/i18n";

/** Una por tamaño, y solo una a la vista: al final de Cuenta (celular) o junto al nombre (tableta y computadora). */
export function SignOut({ block = false }: { block?: boolean }) {
  return (
    <form action={signOut}>
      <Button type="submit" data-leaves="" variant="neutral" block={block}>
        <Icon name="logOut" />
        {getMessages().account.signOut}
      </Button>
    </form>
  );
}
