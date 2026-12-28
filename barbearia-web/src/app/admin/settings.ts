import { Component, computed, inject, signal } from '@angular/core';
import { AdminService, AdminSettings, isUnauthorized } from '../admin.service';
import { errorMessage } from '../api.service';

interface DayDraft {
  weekday: number;
  label: string;
  open: boolean;
  start: string;
  end: string;
  breakStart: string;
  breakEnd: string;
}

// Segunda a domingo (0 = domingo na API)
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const LABELS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

const toMin = (t: string): number => {
  const m = TIME.exec(t);
  return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
};

@Component({
  selector: 'app-settings',
  templateUrl: './settings.html',
  styleUrl: './settings.css',
})
export class SettingsSection {
  private admin = inject(AdminService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly saved = signal(false);

  readonly shopName = signal('');
  readonly whatsapp = signal('');
  readonly slotStep = signal('30');
  readonly minAdvance = signal('60');
  readonly maxDays = signal('30');
  readonly week = signal<DayDraft[]>([]);

  /** Primeiro problema encontrado no formulário (vazio = tudo certo). */
  readonly problem = computed(() => {
    if (this.shopName().trim().length < 2) return 'Informe o nome da barbearia.';
    const wa = this.whatsapp();
    if (wa !== '' && (wa.length < 12 || wa.length > 13)) {
      return 'WhatsApp: use 55 + DDD + número (12 ou 13 números).';
    }
    const days = Number(this.maxDays());
    if (!Number.isInteger(days) || days < 1 || days > 90) return 'Dias à frente: entre 1 e 90.';
    const adv = Number(this.minAdvance());
    if (!Number.isInteger(adv) || adv < 0 || adv > 1440) return 'Antecedência mínima: entre 0 e 1440 minutos.';

    for (const d of this.week()) {
      if (!d.open) continue;
      if (toMin(d.start) < 0 || toMin(d.end) < 0 || toMin(d.start) >= toMin(d.end)) {
        return `${d.label}: o horário de abertura precisa ser antes do fechamento.`;
      }
      if (d.breakStart || d.breakEnd) {
        const s = toMin(d.breakStart);
        const e = toMin(d.breakEnd);
        if (s < 0 || e < 0 || s >= e) return `${d.label}: confira o início e o fim da pausa.`;
      }
    }
    return '';
  });

  readonly canSave = computed(() => !this.saving() && !this.loading() && this.problem() === '');

  constructor() {
    this.load();
  }

  private fill(s: AdminSettings) {
    this.shopName.set(s.shopName);
    this.whatsapp.set(s.whatsappNumber ?? '');
    this.slotStep.set(String(s.slotStep));
    this.minAdvance.set(String(s.minAdvanceMinutes));
    this.maxDays.set(String(s.maxDaysAhead));
    this.week.set(
      ORDER.map((weekday) => {
        const d = s.week.find((x) => x.weekday === weekday);
        return {
          weekday,
          label: LABELS[weekday],
          open: d?.open ?? false,
          start: d?.start ?? '09:00',
          end: d?.end ?? '19:00',
          breakStart: d?.breakStart ?? '',
          breakEnd: d?.breakEnd ?? '',
        };
      }),
    );
  }

  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      this.fill(await this.admin.settings());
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

  checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  onWhatsapp(event: Event) {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 13);
    input.value = digits;
    this.whatsapp.set(digits);
    this.saved.set(false);
  }

  touch() {
    this.saved.set(false);
  }

  setDay(weekday: number, patch: Partial<DayDraft>) {
    this.week.update((list) => list.map((d) => (d.weekday === weekday ? { ...d, ...patch } : d)));
    this.saved.set(false);
  }

  async save() {
    if (!this.canSave()) return;
    this.saving.set(true);
    this.error.set('');
    this.saved.set(false);
    try {
      const result = await this.admin.saveSettings({
        shopName: this.shopName().trim(),
        whatsappNumber: this.whatsapp(),
        slotStep: Number(this.slotStep()),
        minAdvanceMinutes: Number(this.minAdvance()),
        maxDaysAhead: Number(this.maxDays()),
        week: this.week().map((d) => ({
          weekday: d.weekday,
          open: d.open,
          start: d.start,
          end: d.end,
          breakStart: d.breakStart || null,
          breakEnd: d.breakEnd || null,
        })),
      });
      this.fill(result);
      this.saved.set(true);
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
}
