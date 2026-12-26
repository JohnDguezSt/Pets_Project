import type { Metadata } from "next";
import { ForgetFiles } from "@/features/account/ForgetFiles";
import { FormLink } from "@/features/forms/FormShell";
import { Hero, heroActions, OutsidePage } from "@/features/outside/OutsidePage";
import { getMessages } from "@/i18n";

const t = getMessages().account.deletion;

export const metadata: Metadata = { title: t.doneTitle, robots: { index: false } };

/** Final de «Eliminar tu cuenta»: ya no hay sesión ni datos. */
export default function AccountDeletedPage() {
  return (
    <OutsidePage kind="notice">
      <Hero art={["pawPrint", "heart"]} title={t.doneTitle} text={t.doneText}>
        <div className={heroActions}>
          <FormLink look="solid" href="/">
            {t.doneAction}
          </FormLink>
        </div>
      </Hero>
      <ForgetFiles />
    </OutsidePage>
  );
}
