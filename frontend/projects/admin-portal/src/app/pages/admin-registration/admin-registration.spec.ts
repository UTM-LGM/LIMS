import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideLimsTestConfig } from 'shared-ui';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminRegistration } from './admin-registration';

describe('AdminRegistration', () => {
  let component: AdminRegistration;
  let fixture: ComponentFixture<AdminRegistration>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminRegistration],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), provideLimsTestConfig()],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminRegistration);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
