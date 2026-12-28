import { Routes } from '@angular/router';
import { AdminPage } from './admin/admin';
import { BookingPage } from './booking/booking';

export const routes: Routes = [
  { path: '', component: BookingPage, title: 'Agendar horário' },
  { path: 'admin', component: AdminPage, title: 'Painel do barbeiro' },
  { path: '**', redirectTo: '' },
];
