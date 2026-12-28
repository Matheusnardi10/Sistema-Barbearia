import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from './config';

export interface Shop {
  shopName: string;
  maxDaysAhead: number;
  week: { weekday: number; open: boolean; start: string; end: string }[];
}

export interface Service {
  id: number;
  name: string;
  duration: number;
  price: number;
}

export interface Availability {
  date: string;
  serviceId: number;
  duration: number;
  slots: string[];
}

export interface Booking {
  id: number;
  serviceName: string;
  date: string;
  time: string;
  endTime: string;
  whatsappUrl: string | null;
}

export interface BookingRequest {
  serviceId: number;
  date: string;
  time: string;
  clientName: string;
  clientPhone: string;
}

/** Transforma qualquer erro de HTTP em uma mensagem amigável. */
export function errorMessage(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    if (e.status === 0) {
      return 'Não foi possível conectar ao servidor. Verifique se a API está rodando.';
    }
    if (e.error && typeof e.error.error === 'string') {
      return e.error.error;
    }
  }
  return 'Algo deu errado. Tente novamente.';
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  shop(): Promise<Shop> {
    return firstValueFrom(this.http.get<Shop>(`${API_URL}/shop`));
  }

  services(): Promise<Service[]> {
    return firstValueFrom(this.http.get<Service[]>(`${API_URL}/services`));
  }

  availability(date: string, serviceId: number): Promise<Availability> {
    return firstValueFrom(
      this.http.get<Availability>(`${API_URL}/availability`, {
        params: { date, serviceId },
      }),
    );
  }

  book(data: BookingRequest): Promise<Booking> {
    return firstValueFrom(this.http.post<Booking>(`${API_URL}/appointments`, data));
  }
}
