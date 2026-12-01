import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LabTesting } from './lab-testing';

describe('LabTesting', () => {
  let component: LabTesting;
  let fixture: ComponentFixture<LabTesting>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LabTesting],
    }).compileComponents();

    fixture = TestBed.createComponent(LabTesting);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
