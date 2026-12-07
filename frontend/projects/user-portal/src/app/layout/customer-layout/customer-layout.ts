import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from 'shared-ui';

@Component({
  selector: 'app-customer-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './customer-layout.html',
  styleUrl: './customer-layout.css'
})
export class CustomerLayout {
  private readonly auth = inject(AuthService);

  /** Logged-in user ID shown in the header (URS 5.1 / 6.1 / 7.1). */
  readonly userId = this.auth.displayUserId;

  menuItems = [
    { label: 'Inquiry / Get Quote', route: '/portal/inquiry', icon: '📄' },
    { label: 'Registration', route: '/portal/registration', icon: '🪪' },
    { label: 'Payment', route: '/portal/payment', icon: '💳' },
    { label: 'Status', route: '/portal/status', icon: '🔄' },
    { label: 'Dashboard', route: '/portal/dashboard', icon: '📊' }
  ];

  logout() {
    void this.auth.logout();
  }
}