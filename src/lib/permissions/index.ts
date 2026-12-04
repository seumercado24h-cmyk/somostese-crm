export type Permission = string;

export class PermissionSet {
  private readonly set: Set<string>;
  constructor(perms: Iterable<string>) {
    this.set = new Set(perms);
  }
  has(p: Permission) {
    return this.set.has(p);
  }
  any(...ps: Permission[]) {
    return ps.some((p) => this.set.has(p));
  }
  toArray() {
    return [...this.set];
  }
}

export const ROLE_LABELS: Record<string, string> = {
  admin: "Administrador",
  gestor: "Gestor",
  comercial: "Comercial",
  atendimento: "Atendimento",
  customer_success: "Customer Success",
  financeiro: "Financeiro",
};
