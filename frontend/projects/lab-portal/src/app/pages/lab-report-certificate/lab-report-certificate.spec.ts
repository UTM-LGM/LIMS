import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideLimsTestConfig } from 'shared-ui';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LabReportCertificate } from './lab-report-certificate';

describe('LabReportCertificate', () => {
  let component: LabReportCertificate;
  let fixture: ComponentFixture<LabReportCertificate>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LabReportCertificate],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), provideLimsTestConfig()],
    }).compileComponents();

    fixture = TestBed.createComponent(LabReportCertificate);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
