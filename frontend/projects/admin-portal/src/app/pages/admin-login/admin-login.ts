import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-admin-login',
  imports: [FormsModule, RouterLink],
  templateUrl: './admin-login.html',
  styleUrl: './admin-login.css'
})
export class AdminLogin {
  staffIdOrEmail = '';
  password = '';
  errorMessage = '';

  constructor(private router: Router) {}

  onAdminLogin() {
    if (!this.staffIdOrEmail.trim() || !this.password) {
      this.errorMessage = 'Please enter your MRB Staff ID / Email and password.';
      return;
    }

    this.errorMessage = '';
    this.router.navigate(['/']);
  }
}