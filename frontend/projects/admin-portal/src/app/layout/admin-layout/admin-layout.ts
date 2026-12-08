import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from 'shared-ui';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css'
})
export class AdminLayout {
  private readonly auth = inject(AuthService);

  /** Logged-in user ID shown in the header (URS 5.1 / 6.1 / 7.1). */
  readonly adminUserId = this.auth.displayUserId;

  adminMenuItems = [
    { label: 'Inquiry', route: '/inquiry', icon: '📄' },
    { label: 'Registration', route: '/registration', icon: '🪪' },
    { label: 'Payment', route: '/payment', icon: '💳' },
    { label: 'Status', route: '/status', icon: '🔄' },
    { label: 'Dashboard', route: '/dashboard', icon: '📊' }
  ];

  logout() {
    void this.auth.logout();
  }
}