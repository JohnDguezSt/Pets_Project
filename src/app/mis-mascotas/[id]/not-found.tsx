import { FormLink } from "@/features/forms/FormShell";
import { Hero, heroActions, OutsidePage } from "@/features/outside/OutsidePage";
import { getMessages } from "@/i18n";

/** Igual si el animal no existe o si no es de la persona: no se revela cuál de las dos. */
export default function AnimalNotFound() {
  const t = getMessages().animalProfile;
  return (
    <OutsidePage kind="notice">
      <Hero art={["dog", "pawPrint"]} title={t.notFoundTitle} text={t.notFound}>
        <div className={heroActions}>
          <FormLink look="solid" href="/mis-mascotas">
            {getMessages().lost.pets}
          </FormLink>
        </div>
      </Hero>
    </OutsidePage>
  );
}
