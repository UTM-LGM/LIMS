import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideLimsTestConfig } from './provide-lims-auth';
import { StaffLogin } from './staff-login';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('StaffLogin', () => {
  async function setup() {
    TestBed.configureTestingModule({
      imports: [StaffLogin],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideLimsTestConfig({ userType: 'Staff', allowedRoles: ['Admin'] }),
      ],
    });
    const fixture = TestBed.createComponent(StaffLogin);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement, http: TestBed.inject(HttpTestingController) };
  }

  const button = (el: HTMLElement, text: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(text)) as HTMLButtonElement;

  it('requests a temporary password and returns to sign-in with a neutral message', async () => {
    const { fixture, el, http } = await setup();
    fixture.componentInstance.login = 'nur@lgm.gov.my';

    button(el, 'Forgot password?').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.forgotEmail).toBe('nur@lgm.gov.my');

    button(el, 'Send temporary password').click();
    const call = http.expectOne('http://api.test/api/v1/auth/forgot-password');
    expect(call.request.body).toEqual({ email: 'nur@lgm.gov.my' });
    call.flush(null, { status: 202, statusText: 'Accepted' });
    await settle();
    await fixture.whenStable();

    expect(el.textContent).toContain('If the email is registered, a temporary password has been sent');
    expect(button(el, 'Forgot password?')).toBeTruthy();
    http.verify();
  });

  it('asks for an email, not a staff ID', async () => {
    const { fixture, el, http } = await setup();
    fixture.componentInstance.login = 'S12345';

    button(el, 'Forgot password?').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.forgotEmail).toBe('');

    button(el, 'Send temporary password').click();
    await fixture.whenStable();
    expect(el.textContent).toContain('staff ID cannot be used here');
    http.expectNone('http://api.test/api/v1/auth/forgot-password');
  });

  it('shows the password in plain text when Show is clicked', async () => {
    const { fixture, el } = await setup();
    const input = () => el.querySelector('#password') as HTMLInputElement;

    expect(input().type).toBe('password');
    button(el, 'Show').click();
    await fixture.whenStable();
    expect(input().type).toBe('text');

    button(el, 'Hide').click();
    await fixture.whenStable();
    expect(input().type).toBe('password');
  });
});
