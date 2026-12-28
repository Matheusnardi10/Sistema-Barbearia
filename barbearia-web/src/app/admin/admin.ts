import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { AdminService } from '../admin.service';
import { errorMessage } from '../api.service';
import { AgendaSection } from './agenda';
import { BlocksSection } from './blocks';
import { ServicesSection } from './services';
import { SettingsSection } from './settings';

type Tab = 'agenda' | 'bloqueios' | 'servicos' | 'ajustes';

@Component({
  selector: 'app-admin',
  imports: [AgendaSection, BlocksSection, ServicesSection, SettingsSection],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})
export class AdminPage {
  readonly admin = inject(AdminService);

  readonly tab = signal<Tab>('agenda');
  readonly password = signal('');
  readonly error = signal('');
  readonly busy = signal(false);

  onPassword(event: Event) {
    this.password.set((event.target as HTMLInputElement).value);
  }

  async login() {
    if (!this.password()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.admin.login(this.password());
      this.password.set('');
    } catch (e) {
      this.error.set(
        e instanceof HttpErrorResponse && e.status === 401 ? 'Senha incorreta.' : errorMessage(e),
      );
    } finally {
      this.busy.set(false);
    }
  }

  logout() {
    this.admin.logout();
  }
}
