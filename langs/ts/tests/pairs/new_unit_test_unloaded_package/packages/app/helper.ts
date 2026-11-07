// a helper the unit imports dynamically (as n8n's sandbox-tracing.ts imports langsmith-tracing.ts): the load never linked
// it, the unit's call does, and with it the package it imports, whose binding it reads as a value (`instanceof`)
import Form from 'pkg-form';

export function isForm(v: unknown): boolean {
  return v instanceof Form;
}
