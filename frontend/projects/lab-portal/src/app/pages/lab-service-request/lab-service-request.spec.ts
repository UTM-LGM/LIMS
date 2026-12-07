import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideLimsTestConfig } from 'shared-ui';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LabServiceRequest } from './lab-service-request';

describe('LabServiceRequest', () => {
  let component: LabServiceRequest;
  let fixture: ComponentFixture<LabServiceRequest>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LabServiceRequest],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), provideLimsTestConfig()],
    }).compileComponents();

    fixture = TestBed.createComponent(LabServiceRequest);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
