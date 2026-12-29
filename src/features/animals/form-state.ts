/** Los contactos de emergencia, en orden; van en campos sueltos: «contact1_name»… */
export const CONTACTS = [1, 2] as const;
export type ContactPart = "name" | "relation" | "phone";
export type ContactField = `contact${(typeof CONTACTS)[number]}_${ContactPart}`;
export type ContactValues = Partial<Record<ContactPart, string>>;

/** Campos del formulario de alta que pueden mostrar un error. */
export type AnimalField = "name" | "taxon" | "birth" | "arrived" | "breed" | "marks" | "microchip" | "handling" | ContactField;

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
  microchip?: string;
  /** Solo al editar: cómo tratarla en el día a día. */
  handling?: string;
  /** Solo al editar; undefined = no se preguntó y no se cambia. */
  contacts?: ContactValues[];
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

/** Lo opcional, cada tema en su tarjeta; también es el `?dato=` con que el perfil abre la suya. */
export const EXTRAS = ["birth", "sex", "identity", "care", "contacts", "more"] as const;
export type Extra = (typeof EXTRAS)[number];

/** Largos máximos; la base los vuelve a comprobar. */
export const BREED_MAX = 60;
export const MARKS_MAX = 300;
export const HANDLING_MAX = 300;
export const CONTACT_MAX = { name: 80, relation: 40, phone: 30 } as const;
