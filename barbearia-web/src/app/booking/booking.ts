import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { ApiService, Booking, Service, Shop, errorMessage } from '../api.service';

type Step = 1 | 2 | 3 | 4 | 5;

interface Day {
  date: string; // YYYY-MM-DD
  weekday: string;
  day: string;
  month: string;
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const pad = (n: number) => String(n).padStart(2, '0');

@Component({
  selector: 'app-booking',
  templateUrl: './booking.html',
  styleUrl: './booking.css',
})
export class BookingPage {
  private api = inject(ApiService);
  private slotsRequest = 0;

  readonly steps = [1, 2, 3, 4];

  readonly step = signal<Step>(1);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly shop = signal<Shop | null>(null);
  readonly services = signal<Service[]>([]);

  readonly selectedService = signal<Service | null>(null);
  readonly selectedDate = signal('');
  readonly slots = signal<string[]>([]);
  readonly loadingSlots = signal(false);
  readonly selectedTime = signal('');

  readonly clientName = signal('');
  readonly clientPhone = signal('');
  readonly submitting = signal(false);
  readonly booking = signal<Booking | null>(null);

  /** Próximos dias em que a barbearia abre. */
  readonly days = computed<Day[]>(() => {
    const shop = this.shop();
    if (!shop) return [];
    const openByWeekday = new Map(shop.week.map((w) => [w.weekday, w.open]));
    const today = new Date();
    const out: Day[] = [];
    for (let i = 0; i <= shop.maxDaysAhead; i++) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      if (!openByWeekday.get(d.getDay())) continue;
      out.push({
        date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        weekday: WEEKDAYS[d.getDay()],
        day: pad(d.getDate()),
        month: MONTHS[d.getMonth()],
      });
    }
    return out;
  });

  readonly canSubmit = computed(() => {
    const phoneDigits = this.clientPhone().replace(/\D/g, '');
    return (
      this.clientName().trim().length >= 2 &&
      this.clientName().trim().length <= 100 &&
      !!this.selectedService() && !!this.selectedDate() && !!this.selectedTime() &&
      (phoneDigits.length === 10 || phoneDigits.length === 11) &&
      !this.submitting()
    );
  });

  constructor() {
    this.load();
  }

  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      const [shop, services] = await Promise.all([this.api.shop(), this.api.services()]);
      this.shop.set(shop);
      this.services.set(services);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  chooseService(service: Service) {
    this.slotsRequest++;
    this.loadingSlots.set(false);
    this.selectedService.set(service);
    this.selectedDate.set('');
    this.selectedTime.set('');
    this.slots.set([]);
    this.error.set('');
    this.step.set(2);
  }

  async chooseDate(date: string) {
    this.selectedDate.set(date);
    this.selectedTime.set('');
    this.error.set('');
    this.step.set(3);
    await this.loadSlots();
  }

  async loadSlots() {
    const service = this.selectedService();
    const date = this.selectedDate();
    if (!service || !date) return;
    const request = ++this.slotsRequest;
    this.slots.set([]);
    this.loadingSlots.set(true);
    try {
      const result = await this.api.availability(date, service.id);
      if (request === this.slotsRequest) this.slots.set(result.slots);
    } catch (e) {
      if (request !== this.slotsRequest) return;
      this.slots.set([]);
      this.error.set(errorMessage(e));
    } finally {
      if (request === this.slotsRequest) this.loadingSlots.set(false);
    }
  }

  chooseTime(time: string) {
    this.selectedTime.set(time);
    this.error.set('');
    this.step.set(4);
  }

  back() {
    if (this.submitting()) return;
    this.slotsRequest++;
    this.loadingSlots.set(false);
    this.error.set('');
    const current = this.step();
    if (current > 1 && current < 5) this.step.set((current - 1) as Step);
  }

  onName(event: Event) {
    this.clientName.set((event.target as HTMLInputElement).value);
  }

  onPhone(event: Event) {
    const input = event.target as HTMLInputElement;
    const formatted = this.formatPhone(input.value);
    input.value = formatted; // garante que o campo mostra o texto formatado
    this.clientPhone.set(formatted);
  }

  async submit() {
    const service = this.selectedService();
    if (!service || !this.canSubmit()) return;
    this.submitting.set(true);
    this.error.set('');
    try {
      const booking = await this.api.book({
        serviceId: service.id,
        date: this.selectedDate(),
        time: this.selectedTime(),
        clientName: this.clientName().trim(),
        clientPhone: this.clientPhone().replace(/\D/g, ''),
      });
      this.booking.set(booking);
      this.step.set(5);
    } catch (e) {
      this.error.set(errorMessage(e));
      if (e instanceof HttpErrorResponse && e.status === 409) {
        // Alguém reservou esse horário antes: volta para a escolha de horário
        this.selectedTime.set('');
        this.step.set(3);
        await this.loadSlots();
      }
    } finally {
      this.submitting.set(false);
    }
  }

  restart() {
    this.slotsRequest++;
    this.loadingSlots.set(false);
    this.step.set(1);
    this.selectedService.set(null);
    this.selectedDate.set('');
    this.selectedTime.set('');
    this.slots.set([]);
    this.clientName.set('');
    this.clientPhone.set('');
    this.booking.set(null);
    this.error.set('');
  }

  money(value: number): string {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  /** '2026-11-19' -> 'Qui, 19/11' */
  prettyDate(date: string): string {
    const [y, m, d] = date.split('-').map(Number);
    const weekday = WEEKDAYS[new Date(y, m - 1, d).getDay()];
    return `${weekday}, ${pad(d)}/${pad(m)}`;
  }

  private formatPhone(value: string): string {
    const d = value.replace(/\D/g, '').slice(0, 11);
    if (d.length === 0) return '';
    if (d.length <= 2) return `(${d}`;
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }
}
