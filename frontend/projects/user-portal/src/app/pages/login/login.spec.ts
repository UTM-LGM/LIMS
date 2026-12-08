import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideLimsTestConfig } from 'shared-ui';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Login } from './login';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), provideLimsTestConfig()],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the password in plain text when Show is clicked', async () => {
    const el = fixture.nativeElement as HTMLElement;
    const input = () => el.querySelector('input[name="password"]') as HTMLInputElement;
    const toggle = el.querySelector('.btn-toggle-pw') as HTMLButtonElement;

    expect(input().type).toBe('password');
    toggle.click();
    await fixture.whenStable();
    expect(input().type).toBe('text');
    expect(toggle.textContent?.trim()).toBe('Hide');

    toggle.click();
    await fixture.whenStable();
    expect(input().type).toBe('password');
  });
});
