/** Campos del formulario de alta que pueden mostrar un error. */
export type AnimalField = "name" | "taxon" | "birth" | "arrived";

/** Lo que la persona escribió, para volver a mostrarlo si hay errores. */
export type AnimalFormValues = {
  name?: string;
  taxonChoice?: string;
  taxonListed?: string;
  uncertain?: boolean;
  sex?: string;
  birthPrecision?: string;
  birthDay?: string;
  birthMonth?: string;
  birthYear?: string;
  sterilized?: string;
  /** Solo al editar: día en que llegó a casa (AAAA-MM-DD) o vacío. */
  arrivedOn?: string;
  /** Solo al editar y si aplica; undefined = no se preguntó y no se cambia. */
  celebrateMonths?: boolean;
};

export type AnimalFormState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<Record<AnimalField, string>>;
  values?: AnimalFormValues;
  /** Cambia en cada envío con error para volver a montar los campos con `values`. */
  attempt: number;
};


/** Valor del grupo de especie que muestra la lista completa. */
export const OTHER_SPECIES = "lista";
