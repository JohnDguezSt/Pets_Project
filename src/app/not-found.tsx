import type { Metadata } from "next";
import Link from "next/link";
import { FormLink } from "@/features/forms/FormShell";
import { Hero, heroActions, OutsidePage, outsideNote } from "@/features/outside/OutsidePage";
import { getMessages } from "@/i18n";

const t = getMessages().lost;

export const metadata: Metadata = { title: t.title };

/** Una dirección que no existe. */
export default function NotFound() {
  return (
    <OutsidePage kind="notice">
      <Hero art={["dog", "pawPrint"]} title={t.title} text={t.text}>
        <div className={heroActions}>
          <FormLink look="solid" href="/">
            {t.home}
          </FormLink>
        </div>
        <p className={outsideNote}>
          <Link href="/mis-mascotas">{t.pets}</Link>
        </p>
      </Hero>
    </OutsidePage>
  );
}
