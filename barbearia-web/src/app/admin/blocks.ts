import { Component, computed, inject, signal } from '@angular/core';
import { AdminBlock, AdminService, isUnauthorized } from '../admin.service';
import { errorMessage } from '../api.service';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const pad = (n: number) => String(n).padStart(2, '0');

function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toMin(hhmm: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function toHHMM(min: number): string {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

@Component({
  selector: 'app-blocks',
  templateUrl: './blocks.html',
  styleUrl: './blocks.css',
})
export class BlocksSection {
  private admin = inject(AdminService);

  readonly minDate = toDateStr(new Date());

  readonly items = signal<AdminBlock[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly saving = signal(false);
  readonly removingId = signal<number | null>(null);

  // formulário
  readonly blockDate = signal(this.minDate);
  readonly allDay = signal(true);
  readonly startTime = signal('12:00');
  readonly endTime = signal('13:00');
  readonly reason = signal('');

  readonly canSave = computed(() => {
    if (this.saving() || !this.blockDate() || this.blockDate() < this.minDate) return false;
    if (this.allDay()) return true;
    const start = toMin(this.startTime());
    const end = toMin(this.endTime());
    return start !== null && end !== null && start < end;
  });

  constructor() {
    this.load();
  }

  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      this.items.set(await this.admin.blocks(this.minDate));
    } catch (e) {
      if (isUnauthorized(e)) {
        this.admin.logout();
        return;
      }
      this.error.set(errorMessage(e));
    }
    this.loading.set(false);
  }

  onDate(event: Event) {
    this.blockDate.set((event.target as HTMLInputElement).value);
  }
  onAllDay(event: Event) {
    this.allDay.set((event.target as HTMLInputElement).checked);
  }
  onStart(event: Event) {
    this.startTime.set((event.target as HTMLInputElement).value);
  }
  onEnd(event: Event) {
    this.endTime.set((event.target as HTMLInputElement).value);
  }
  onReason(event: Event) {
    this.reason.set((event.target as HTMLInputElement).value);
  }

  async save() {
    if (!this.canSave()) return;
    this.saving.set(true);
    this.error.set('');
    try {
      const date = this.blockDate();
      const allDay = this.allDay();
      const startMin = allDay ? 0 : (toMin(this.startTime()) ?? 0);
      const endMin = allDay ? 1440 : (toMin(this.endTime()) ?? 1440);

      // Avisa se já existe cliente agendado nesse período (o bloqueio não cancela ninguém)
      const day = await this.admin.appointments(date);
      const clash = day.filter(
        (a) =>
          a.status !== 'cancelado' &&
          (toMin(a.time) ?? 0) < endMin &&
          startMin < (toMin(a.endTime) ?? 0),
      );
      if (clash.length) {
        const names = clash.map((a) => `${a.time} ${a.clientName}`).join(', ');
        const ok = confirm(
          `Já existe agendamento nesse período (${names}). O bloqueio não cancela esses clientes. Bloquear mesmo assim?`,
        );
        if (!ok) return;
      }

      const block = await this.admin.addBlock({
        date,
        start: allDay ? undefined : this.startTime(),
        end: allDay ? undefined : this.endTime(),
        reason: this.reason().trim(),
      });
      this.items.update((list) =>
        [...list, block].sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin),
      );
      this.reason.set('');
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

  async remove(b: AdminBlock) {
    if (!confirm(`Remover o bloqueio de ${this.prettyDate(b.date)} (${this.period(b)})?`)) return;
    this.removingId.set(b.id);
    this.error.set('');
    try {
      await this.admin.deleteBlock(b.id);
      this.items.update((list) => list.filter((x) => x.id !== b.id));
    } catch (e) {
      if (isUnauthorized(e)) {
        this.admin.logout();
        return;
      }
      this.error.set(errorMessage(e));
    } finally {
      this.removingId.set(null);
    }
  }

  prettyDate(date: string): string {
    const [y, m, d] = date.split('-').map(Number);
    return `${WEEKDAYS[new Date(y, m - 1, d).getDay()]}, ${pad(d)}/${pad(m)}`;
  }

  period(b: AdminBlock): string {
    return b.startMin === 0 && b.endMin === 1440
      ? 'Dia inteiro'
      : `${toHHMM(b.startMin)} às ${toHHMM(b.endMin)}`;
  }
}
