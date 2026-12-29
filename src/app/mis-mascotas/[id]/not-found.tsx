import { FormLink } from "@/features/forms/FormShell";
import { outsideActions, OutsideFrame, OutsidePage } from "@/features/outside/OutsidePage";
import { getMessages } from "@/i18n";

/** Igual si el animal no existe o si no es de la persona: no se revela cuál de las dos. */
export default function AnimalNotFound() {
  const t = getMessages().animalProfile;
  return (
    <OutsideFrame>
      <OutsidePage kind="notice" title={t.notFoundTitle} text={t.notFound}>
          <div className={outsideActions}>
            <FormLink look="main" href="/mis-mascotas">
              {getMessages().lost.pets}
            </FormLink>
          </div>
      </OutsidePage>
    </OutsideFrame>
  );
}
