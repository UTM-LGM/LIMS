import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css'
})
export class AdminLayout {
  adminUserId = 'MIZA';

  adminMenuItems = [
    { label: 'Inquiry', route: '/inquiry', icon: '📄' },
    { label: 'Registration', route: '/registration', icon: '🪪' },
    { label: 'Payment', route: '/payment', icon: '💳' },
    { label: 'Status', route: '/status', icon: '🔄' },
    { label: 'Dashboard', route: '/dashboard', icon: '📊' }
  ];

  constructor(private router: Router) { }

  logout() {
    this.router.navigate(['/login']);
  }
}