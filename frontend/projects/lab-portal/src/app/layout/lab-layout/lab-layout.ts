import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-lab-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './lab-layout.html',
  styleUrl: './lab-layout.css'
})
export class LabLayout {
  labUserProfile = 'USUAL DATA';

  labMenuItems = [
    { label: 'Service Request', route: '/service-request', icon: '📄' },
    { label: 'Testing/Calibration/Works', route: '/testing', icon: '🔬' },
    { label: 'Report/Certificate', route: '/report-certificate', icon: '📜' },
    { label: 'Status', route: '/status', icon: '🔄' },
    { label: 'Dashboard', route: '/dashboard', icon: '📊' }
  ];

  constructor(private router: Router) {}

  logout() {
    this.router.navigate(['/login']);
  }
}