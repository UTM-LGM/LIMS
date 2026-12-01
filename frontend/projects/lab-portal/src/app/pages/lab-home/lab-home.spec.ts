import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LabHome } from './lab-home';

describe('LabHome', () => {
  let component: LabHome;
  let fixture: ComponentFixture<LabHome>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LabHome],
    }).compileComponents();

    fixture = TestBed.createComponent(LabHome);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
