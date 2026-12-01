import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminStatus } from './admin-status';

describe('AdminStatus', () => {
  let component: AdminStatus;
  let fixture: ComponentFixture<AdminStatus>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminStatus],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminStatus);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
