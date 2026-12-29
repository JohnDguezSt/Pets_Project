import { OutsideFrame } from "@/features/outside/OutsidePage";

/** Pantallas sin sesión: comparten el cielo, que sigue su curso al pasar de una a otra. */
export default function OutsideLayout({ children }: { children: React.ReactNode }) {
  return <OutsideFrame>{children}</OutsideFrame>;
}
