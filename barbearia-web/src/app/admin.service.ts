import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from './config';

export type Status = 'confirmado' | 'cancelado' | 'concluido';

export interface AdminAppointment {
  id: number;
  serviceId: number;
  serviceName: string;
  price: number;
  date: string;
  clientName: string;
  clientPhone: string;
  status: Status;
  time: string;
  endTime: string;
}

export interface AdminBlock {
  id: number;
  date: string;
  startMin: number;
  endMin: number;
  reason: string;
}

export interface ServiceItem {
  id: number;
  name: string;
  duration: number;
  price: number;
  active: boolean;
}

export interface AdminDay {
  weekday: number; // 0 = domingo
  open: boolean;
  start: string;
  end: string;
  breakStart: string | null;
  breakEnd: string | null;
}

export interface AdminSettings {
  shopName: string;
  whatsappNumber: string;
  slotStep: number;
  minAdvanceMinutes: number;
  maxDaysAhead: number;
  week: AdminDay[];
}

const STORAGE_KEY = 'barbearia_admin_key';

export function isUnauthorized(e: unknown): boolean {
  return e instanceof HttpErrorResponse && e.status === 401;
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private http = inject(HttpClient);

  /** Senha do painel (fica salva neste aparelho até clicar em "Sair"). */
  readonly key = signal(this.readStoredKey());
  readonly loggedIn = computed(() => this.key() !== '');

  private readStoredKey(): string {
    try {
      return localStorage.getItem(STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  }

  private headers(): HttpHeaders {
    return new HttpHeaders({ 'x-admin-key': this.key() });
  }

  /** Testa a senha na API; só guarda se estiver correta. */
  async login(password: string): Promise<void> {
    await firstValueFrom(
      this.http.get(`${API_URL}/admin/settings`, {
        headers: new HttpHeaders({ 'x-admin-key': password }),
      }),
    );
    this.key.set(password);
    try {
      localStorage.setItem(STORAGE_KEY, password);
    } catch {
      /* sem armazenamento: continua logado só nesta aba */
    }
  }

  logout(): void {
    this.key.set('');
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignora */
    }
  }

  appointments(date: string): Promise<AdminAppointment[]> {
    return firstValueFrom(
      this.http.get<AdminAppointment[]>(`${API_URL}/admin/appointments`, {
        params: { date },
        headers: this.headers(),
      }),
    );
  }

  setStatus(id: number, status: Status): Promise<{ id: number; status: Status }> {
    return firstValueFrom(
      this.http.patch<{ id: number; status: Status }>(
        `${API_URL}/admin/appointments/${id}`,
        { status },
        { headers: this.headers() },
      ),
    );
  }

  blocks(from: string): Promise<AdminBlock[]> {
    return firstValueFrom(
      this.http.get<AdminBlock[]>(`${API_URL}/admin/blocks`, {
        params: { from },
        headers: this.headers(),
      }),
    );
  }

  addBlock(data: { date: string; start?: string; end?: string; reason: string }): Promise<AdminBlock> {
    return firstValueFrom(
      this.http.post<AdminBlock>(`${API_URL}/admin/blocks`, data, { headers: this.headers() }),
    );
  }

  async deleteBlock(id: number): Promise<void> {
    await firstValueFrom(
      this.http.delete(`${API_URL}/admin/blocks/${id}`, { headers: this.headers() }),
    );
  }

  services(): Promise<ServiceItem[]> {
    return firstValueFrom(
      this.http.get<ServiceItem[]>(`${API_URL}/admin/services`, { headers: this.headers() }),
    );
  }

  createService(data: { name: string; duration: number; price: number }): Promise<ServiceItem> {
    return firstValueFrom(
      this.http.post<ServiceItem>(`${API_URL}/admin/services`, data, { headers: this.headers() }),
    );
  }

  updateService(id: number, data: Partial<Omit<ServiceItem, 'id'>>): Promise<ServiceItem> {
    return firstValueFrom(
      this.http.put<ServiceItem>(`${API_URL}/admin/services/${id}`, data, { headers: this.headers() }),
    );
  }

  settings(): Promise<AdminSettings> {
    return firstValueFrom(
      this.http.get<AdminSettings>(`${API_URL}/admin/settings`, { headers: this.headers() }),
    );
  }

  saveSettings(data: AdminSettings): Promise<AdminSettings> {
    return firstValueFrom(
      this.http.put<AdminSettings>(`${API_URL}/admin/settings`, data, { headers: this.headers() }),
    );
  }
}
