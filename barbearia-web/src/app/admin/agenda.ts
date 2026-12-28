import { Component, computed, inject, signal } from '@angular/core';
import { AdminAppointment, AdminService, Status, isUnauthorized } from '../admin.service';
import { errorMessage } from '../api.service';

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const pad = (n: number) => String(n).padStart(2, '0');

function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

@Component({
  selector: 'app-agenda',
  templateUrl: './agenda.html',
  styleUrl: './agenda.css',
})
export class AgendaSection {
  private admin = inject(AdminService);
  private seq = 0;

  readonly date = signal(toDateStr(new Date()));
  readonly items = signal<AdminAppointment[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly busyId = signal<number | null>(null);

  readonly isToday = computed(() => this.date() === toDateStr(new Date()));

  readonly prettyDate = computed(() => {
    const [y, m, d] = this.date().split('-').map(Number);
    return `${WEEKDAYS[new Date(y, m - 1, d).getDay()]}, ${pad(d)}/${pad(m)}`;
  });

  private readonly active = computed(() => this.items().filter((a) => a.status !== 'cancelado'));
  readonly activeCount = computed(() => this.active().length);
  readonly expected = computed(() => this.active().reduce((sum, a) => sum + a.price, 0));

  constructor() {
    this.load();
  }

  async load() {
    const seq = ++this.seq;
    this.loading.set(true);
    this.error.set('');
    try {
      const list = await this.admin.appointments(this.date());
      if (seq !== this.seq) return; // chegou uma resposta mais nova
      this.items.set(list);
    } catch (e) {
      if (seq !== this.seq) return;
      if (isUnauthorized(e)) {
        this.admin.logout();
        return;
      }
      this.items.set([]);
      this.error.set(errorMessage(e));
    }
    this.loading.set(false);
  }

  shiftDay(delta: number) {
    const [y, m, d] = this.date().split('-').map(Number);
    this.date.set(toDateStr(new Date(y, m - 1, d + delta)));
    this.load();
  }

  goToday() {
    this.date.set(toDateStr(new Date()));
    this.load();
  }

  onDate(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    if (!value) return;
    this.date.set(value);
    this.load();
  }

  async setStatus(a: AdminAppointment, status: Status) {
    this.busyId.set(a.id);
    this.error.set('');
    try {
      const res = await this.admin.setStatus(a.id, status);
      this.items.update((list) =>
        list.map((x) => (x.id === a.id ? { ...x, status: res.status } : x)),
      );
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

  cancel(a: AdminAppointment) {
    if (confirm(`Cancelar o horário de ${a.clientName} às ${a.time}?`)) {
      this.setStatus(a, 'cancelado');
    }
  }

  statusLabel(status: Status): string {
    return { confirmado: 'Confirmado', concluido: 'Concluído', cancelado: 'Cancelado' }[status];
  }

  money(value: number): string {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  phoneLabel(digits: string): string {
    if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    return digits;
  }

  waLink(digits: string): string {
    const number = digits.length <= 11 ? `55${digits}` : digits;
    return `https://wa.me/${number}`;
  }
}
