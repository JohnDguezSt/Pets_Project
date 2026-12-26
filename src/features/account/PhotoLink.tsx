"use client";

import { Icon } from "@/design-system/icons";
import { Alert, ToastArea, useToast } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { appendPhoto, useFormPhoto } from "@/features/animals/useFormPhoto";
import { getMessages } from "@/i18n";
import { uploadMyPhoto } from "./actions";

/** «Agregar / Cambiar foto»: se elige y encuadra en una ventana, y se guarda ahí mismo. */
export function PhotoLink({ hasPhoto }: { hasPhoto: boolean }) {
  const t = getMessages().account.profile;
  const { toast, notify } = useToast();
  const { choose, opening, failed, element } = useFormPhoto({
    previews: ["round"],
    onPhoto: async (photo) => {
      const formData = new FormData();
      appendPhoto(formData, photo);
      URL.revokeObjectURL(photo.url);
      const error = await uploadMyPhoto(formData);
      if (!error) notify(t.photoSaved);
      return error;
    },
  });
  return (
    <>
      <Button variant="secondary" size="sm" aria-haspopup="dialog" aria-busy={opening || undefined} disabled={opening} onClick={choose}>
        <Icon name="camera" />
        {opening ? getMessages().animalPhoto.opening : hasPhoto ? t.photoChange : t.photoAdd}
      </Button>
      {element}
      <ToastArea toast={toast} />
      {failed && !opening ? <Alert tone="danger" announce="polite" title={getMessages().animalForm.page.photoUnreadable} /> : null}
    </>
  );
}
