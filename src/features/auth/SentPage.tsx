"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { FormLink } from "@/features/forms/FormShell";
import { outsideActions, OutsidePage, outsideNote } from "@/features/outside/OutsidePage";

/** «Revisa tu correo»: toma el lugar del formulario y recibe el foco para que se anuncie. */
export function SentPage({ title, text, action, children }: { title: string; text?: string; action: string; children: ReactNode }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    titleRef.current?.focus();
  }, []);
  return (
    <OutsidePage kind="notice" art="envelope" title={title} titleRef={titleRef} text={text}>
        <div className={outsideActions}>
          <FormLink look="main" href="/entrar">
            {action}
          </FormLink>
        </div>
        <div className={outsideNote}>{children}</div>
    </OutsidePage>
  );
}
