---
name: ub-mode
description: >
  Follow the reduced principles when writing or changing code. Every change
  follows First Make it Work, then Then Make it Right, then Follow Practice.
  Use when the user runs /ub-mode or asks for the reduced principles.
---

# ub-mode

> Copia local adaptada para Pets_Project (ver `../README.md`). Cambios respecto al original: sin push directo a la rama principal, sin borrado de worktrees, sin herramientas externas (crapper, dryer, mutator, uml-viewer). Las reglas del proyecto (AGENTS.md, instrucciones del proyecto) tienen prioridad sobre este skill.

Every time you are asked to make a change follow:
* First Make it Work.
* Then Make it Right.
* Follow Practice

# First Make it Work

## Laziness Protocol

* One decision lives in one place.
* Ship the smallest edit that solves the problem.

## Foundational Thinking

* Get the data shape right before you write the logic.
* Do first whatever helps every later phase.
* If a concurrent writer would matter, do not share state.

## TDD

* Write the failing test before you change the code.
* See it fail for the reason you expect.
* Make the smallest change that makes it pass.
* If an honest test is impractical, do not write a bad one.

## Redesign From First Principles

* Do not bolt a new requirement onto the old design.
* Ask what you would have built if it had been there from the start, think that through, and deliver it in pieces.

## Attack the Premise

* When two fixes that share one premise fail the same gate, write that premise in one sentence and count which actors hold the imbalance.
* Remove the assignment.
* Do not start another fix until you have done that.

## Subtract Before You Add

* Take complexity out before you add anything.

## Outcome-Oriented Execution

* Aim at the end state you can check.
* A break in the middle is allowed when you planned it and can undo it.

## Build the Lever

* If the work is not obvious at a glance, build the tool that does it.
* Do one unit by hand, then make the tool match that unit.

## Architecture

### Model the Domain

* Put the domain in a structure that makes the illegal states impossible.
* Maintain a glossary of domain terms.
* If the code is already clear and local, leave it.

### Boundary Discipline

* Check the data where it enters.
* Inside, trust it.
* Keep the business logic in a pure function.

### Type System Discipline

* Make the illegal value impossible to write.
* Parse outside data once, where it comes in.
* Do not silence the compiler.

### Make Operations Idempotent

* Running it twice, or running it after a crash halfway through, ends in the same state.

### Separate Before Serializing Shared State

* If they do not need the same mutable thing, give each its own.
* If they do, allow one writer, and enforce that in the structure.

# Then Make it Right

## Fix Root Causes

* Reproduce it.
* Fix the cause.
* A guard that only hides the crash is not a fix.

## Sequence work into verifiable units

* Finish one small unit and check it.
* Then start the next.

## Test Behavior, Not Implementation

* The test calls the code the way its user does and checks the result that user would see.
* If the test would still pass when every function returned nothing, throw it out.

## Quality gates (adaptado a este proyecto)

* El original pide usar las herramientas externas `crapper`, `dryer`, `mutator` y `uml-viewer`. **No están instaladas en este proyecto y no deben instalarse** sin aprobación explícita del responsable.
* En su lugar, aplica los mismos criterios a mano y con las herramientas que ya tiene el repo (`pnpm check`, pruebas existentes):
  * Funciones pequeñas y con baja complejidad; divide las que tengan muchas ramas.
  * Elimina duplicación evidente.
  * Las pruebas deben fallar si se rompe el comportamiento; borra código muerto.

## Refactoring

* Pin what the code does.
* Change the structure.
* Prove the behavior did not change.

# Practice

## Keep a Log

* Keep a log of every action you take and the reason you took it.
* Report that log upon completion.

## Guard the Context Window

* Keep the main thread small.
* Send the bulk elsewhere, and keep the summary.

## Worktree Cleanup (desactivado en este proyecto)

* No borres worktrees, ramas, carpetas ni archivos para "recuperar disco".
* Si algo parece sobrar, dilo y espera la decisión del responsable.

## Commit y Pull Request

* Commits pequeños y ordenados.
* Cada commit dice por qué, qué cambió y cómo se comprobó.
* **Nunca hagas push directo a `main`.** Trabaja en una rama y abre un Pull Request; todo cambio se fusiona solo después de revisión.
* No hagas force-push ni reescribas historial de ramas compartidas.
