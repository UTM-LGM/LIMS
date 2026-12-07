import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from 'shared-ui';

@Component({
  selector: 'app-lab-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './lab-layout.html',
  styleUrl: './lab-layout.css'
})
export class LabLayout {
  private readonly auth = inject(AuthService);

  /** Logged-in user ID shown in the header (URS 5.1 / 6.1 / 7.1). */
  readonly labUserProfile = this.auth.displayUserId;

  labMenuItems = [
    { label: 'Service Request', route: '/service-request', icon: '📄' },
    { label: 'Testing/Calibration/Works', route: '/testing', icon: '🔬' },
    { label: 'Report/Certificate', route: '/report-certificate', icon: '📜' },
    { label: 'Status', route: '/status', icon: '🔄' },
    { label: 'Dashboard', route: '/dashboard', icon: '📊' }
  ];

  logout() {
    void this.auth.logout();
  }
}