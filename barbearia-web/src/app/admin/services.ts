import { Component, computed, inject, signal } from '@angular/core';
import { AdminService, ServiceItem, isUnauthorized } from '../admin.service';
import { errorMessage } from '../api.service';

@Component({
  selector: 'app-services',
  templateUrl: './services.html',
  styleUrl: './services.css',
})
export class ServicesSection {
  private admin = inject(AdminService);

  readonly items = signal<ServiceItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly saving = signal(false);
  readonly busyId = signal<number | null>(null);

  // formulário (serve para criar e para editar)
  readonly editingId = signal<number | null>(null);
  readonly fName = signal('');
  readonly fDuration = signal('30');
  readonly fPrice = signal('');

  readonly canSave = computed(
    () =>
      !this.saving() &&
      this.fName().trim().length >= 2 &&
      this.parseDuration() !== null &&
      this.parsePrice() !== null,
  );

  constructor() {
    this.load();
  }

  private parseDuration(): number | null {
    const n = Number(this.fDuration());
    return Number.isInteger(n) && n >= 5 ? n : null;
  }

  private parsePrice(): number | null {
    const text = this.fPrice().trim().replace(',', '.');
    const n = Number(text);
    return text !== '' && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
  }

  private sorted(list: ServiceItem[]): ServiceItem[] {
    return [...list].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      this.items.set(await this.admin.services());
    } catch (e) {
      if (isUnauthorized(e)) {
        this.admin.logout();
        return;
      }
      this.error.set(errorMessage(e));
    }
    this.loading.set(false);
  }

  val(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  edit(s: ServiceItem) {
    this.editingId.set(s.id);
    this.fName.set(s.name);
    this.fDuration.set(String(s.duration));
    this.fPrice.set(String(s.price).replace('.', ','));
    this.error.set('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  resetForm() {
    this.editingId.set(null);
    this.fName.set('');
    this.fDuration.set('30');
    this.fPrice.set('');
  }

  async save() {
    const duration = this.parseDuration();
    const price = this.parsePrice();
    if (!this.canSave() || duration === null || price === null) return;

    this.saving.set(true);
    this.error.set('');
    try {
      const data = { name: this.fName().trim(), duration, price };
      const id = this.editingId();
      if (id === null) {
        const created = await this.admin.createService(data);
        this.items.update((list) => this.sorted([...list, created]));
      } else {
        const updated = await this.admin.updateService(id, data);
        this.items.update((list) => this.sorted(list.map((x) => (x.id === id ? updated : x))));
      }
      this.resetForm();
    } catch (e) {
      if (isUnauthorized(e)) {
        this.admin.logout();
        return;
      }
      this.error.set(errorMessage(e));
    } finally {
      this.saving.set(false);
    }
  }

  async toggleActive(s: ServiceItem) {
    if (s.active && !confirm(`Desativar "${s.name}"? Ele deixa de aparecer para os clientes.`)) return;
    this.busyId.set(s.id);
    this.error.set('');
    try {
      const updated = await this.admin.updateService(s.id, { active: !s.active });
      this.items.update((list) => list.map((x) => (x.id === s.id ? updated : x)));
    } catch (e) {
      if (isUnauthorized(e)) {
        this.admin.logout();
        return;
      }
      this.error.set(errorMessage(e));
    } finally {
      this.busyId.set(null);
    }
  }

  money(value: number): string {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
}
