import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideLimsTestConfig } from 'shared-ui';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Register } from './register';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const LOOKUP = 'http://api.test/api/v1/mylesen/U/06/12750';

describe('Register', () => {
  let component: Register;
  let fixture: ComponentFixture<Register>;
  let http: HttpTestingController;
  let el: HTMLElement;

  beforeEach(async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), provideLimsTestConfig()],
    }).compileComponents();

    fixture = TestBed.createComponent(Register);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  async function search(no: string) {
    component.myLesenSearchNo = no;
    const done = (component as any).searchMyLesen() as Promise<void>;
    return done;
  }

  it('fills the company fields from MyLesen and matches the Malay state name', async () => {
    const done = search('U/06/12750');
    http.expectOne(LOOKUP).flush({
      myLesenId: 'U/06/12750',
      company: 'GM NABIELA TRADING',
      addressLine1: 'No 3, Jalan Bunga',
      addressLine2: null,
      postcode: '10200',
      city: 'George Town',
      state: 'Pulau Pinang',
      countryIso: 'MY',
      fullAddress: 'NO 3, JALAN BUNGA, 10200 GEORGE TOWN, PULAU PINANG',
    });
    await done;
    await fixture.whenStable();

    expect(component.formData.company).toBe('GM NABIELA TRADING');
    expect(component.formData.postcode).toBe('10200');
    expect(component.formData.state).toBe('Penang');
    expect(el.textContent).toContain('Company details filled from MyLesen (U/06/12750)');
    expect(el.textContent).toContain('Address in MyLesen: NO 3, JALAN BUNGA');
  });

  it('leaves the state empty and asks the customer to complete it when MyLesen has none', async () => {
    const done = search('U/06/12750');
    http.expectOne(LOOKUP).flush({
      myLesenId: 'U/06/12750', company: 'GM NABIELA TRADING', addressLine1: 'Unit 1', addressLine2: null,
      postcode: '', city: '', state: '', countryIso: 'MY', fullAddress: 'UNIT 1',
    });
    await done;
    expect(component.formData.state).toBe('');
    expect((component as any).myLesenMessage()).toContain('could not be read');
  });

  it('lets the customer type manually when the licence is not found', async () => {
    const done = search('U/06/12750');
    http.expectOne(LOOKUP).flush({ status: 404, code: 'mylesen_not_found' }, { status: 404, statusText: 'Not Found' });
    await done;
    expect((component as any).myLesenError()).toContain('No company details found');
    expect((component as any).hasMyLesenLinked()).toBe(false);
  });

  it('says MyLesen is unavailable on 503', async () => {
    const done = search('U/06/12750');
    http
      .expectOne(LOOKUP)
      .flush({ status: 503, code: 'mylesen_unavailable' }, { status: 503, statusText: 'Service Unavailable' });
    await done;
    expect((component as any).myLesenError()).toContain('MyLesen is not available right now');
  });

  it('sends the linked licence number when registering', async () => {
    const lookup = search('U/06/12750');
    http.expectOne(LOOKUP).flush({
      myLesenId: 'U/06/12750', company: 'GM NABIELA TRADING', addressLine1: 'Unit 1', addressLine2: null,
      postcode: '50450', city: 'Kuala Lumpur', state: 'Kuala Lumpur', countryIso: 'MY', fullAddress: 'UNIT 1',
    });
    await lookup;

    Object.assign(component.formData, {
      firstName: 'Aisyah', lastName: 'Rahman', email: 'aisyah@example.com', contactNumber: '12-345 6789',
      password: 'Rubber2026xyz', confirmPassword: 'Rubber2026xyz',
    });
    const submit = component.onSubmit();
    const call = http.expectOne('http://api.test/api/v1/auth/register');
    expect(call.request.body).toEqual(
      expect.objectContaining({ myLesenId: 'U/06/12750', company: 'GM NABIELA TRADING', state: 'Kuala Lumpur', countryIso: 'MY' })
    );
    call.flush({ userId: 'c2', email: 'aisyah@example.com', verificationEmailSent: true }, { status: 201, statusText: 'Created' });
    await submit;
    await settle();
    expect((component as any).isSubmitted()).toBe(true);
    http.verify();
  });
});
