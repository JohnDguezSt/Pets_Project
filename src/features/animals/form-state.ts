/** Campos del formulario de alta que pueden mostrar un error. */
export type AnimalField = "name" | "taxon" | "birth" | "arrived" | "breed" | "marks" | "microchip";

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
  breed?: string;
  color?: string;
  /** A cuál se parece; solo se pregunta si la raza no lo dice. */
  looksLike?: string;
  marks?: string;
  /** Solo al editar: alergias y condiciones. */
  microchip?: string;
  /** Microchip repetido que la persona ya vio avisado y decidió guardar así. */
  microchipSeen?: string;
};

export type AnimalFormState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<Record<AnimalField, string>>;
  /** Nombre de otro animal suyo con el mismo microchip: es un aviso, no un error. */
  repeatedMicrochip?: string;
  values?: AnimalFormValues;
  /** Cambia en cada envío con error para volver a montar los campos con `values`. */
  attempt: number;
};


/** Valor del grupo de especie que muestra la lista completa. */
export const OTHER_SPECIES = "lista";

/** Largos máximos; la base los vuelve a comprobar. */
export const BREED_MAX = 60;
export const MARKS_MAX = 300;
