import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LabLogin } from './lab-login';

describe('LabLogin', () => {
  let component: LabLogin;
  let fixture: ComponentFixture<LabLogin>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LabLogin],
    }).compileComponents();

    fixture = TestBed.createComponent(LabLogin);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
