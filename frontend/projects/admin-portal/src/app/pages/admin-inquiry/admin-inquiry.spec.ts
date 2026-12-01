import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminInquiry } from './admin-inquiry';

describe('AdminInquiry', () => {
  let component: AdminInquiry;
  let fixture: ComponentFixture<AdminInquiry>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminInquiry],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminInquiry);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
