import { defaultRegistrationForm } from "../domain/registration.ts";
import type { Registration, RegistrationForm } from "../domain/registration.ts";

export type RegistrationStore = {
  form(outingId: string): Promise<RegistrationForm>;
  saveForm(outingId: string, form: RegistrationForm): Promise<RegistrationForm>;
  list(outingId: string): Promise<Registration[]>;
  register(id: string, outingId: string, memberId: string, answers: Record<string, string>): Promise<Registration>;
};

export function registrations(store: RegistrationStore, id: () => string) {
  return {
    form: async (outingId: string) => store.form(outingId),
    saveForm: async (outingId: string, form: RegistrationForm) => store.saveForm(outingId, form),
    list: (outingId: string) => store.list(outingId),
    register: (outingId: string, memberId: string, answers: Record<string, string>) => store.register(id(), outingId, memberId, answers),
    defaults: defaultRegistrationForm,
  };
}

export type RegistrationService = ReturnType<typeof registrations>;
