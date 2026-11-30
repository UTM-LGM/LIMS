import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-registration',
  imports: [FormsModule],
  templateUrl: './registration.html',
  styleUrl: './registration.css'
})
export class Registration {
  referenceNo = 'LGM2026-REQ001';
  isSubmitted = false;
  toastMessage = '';

  form = {
    company: 'Ansell SA',
    addressLine1: 'Lot 42, Kawasan Perindustrian Sungai Buloh',
    addressLine2: 'Jalan Teknologi 3/5, Taman Sains Selangor',
    addressLine3: '47000 Sungai Buloh',
    addressLine4: 'Selangor, Malaysia',
    contactPerson: 'Mohd Khairul Hisham',
    email: 'mkh@rubbertech.com.my',
    date: new Date().toISOString().split('T')[0],
    refPoNo: 'PO-2026-8841',
    telNo: '+603-6145 9400',
    hpNo: '+60 12-345 6789',
    serviceUrgency: 'NORMAL' as 'URGENT' | 'NORMAL',
    testType: 'CHEMICAL' as 'PHYSICAL' | 'CHEMICAL' | 'CALIBRATION',
    testParameterMethod: '1) Extractable Protein Content (ASTM D5712)\n2) Powder Content Test (ASTM D6124)',
    sampleDescription: 'Nitrile Examination Gloves (Powder-Free, Blue, Size M) — Batch #B2026-11A (8 pcs)'
  };

  submitRequisition() {
    this.isSubmitted = true;
    this.toastMessage = `Requisition Form (${this.referenceNo}) submitted successfully! You may now print the official Requisition Form to attach with your physical samples.`;
    setTimeout(() => (this.toastMessage = ''), 7000);
  }

  printRequisition() {
    window.print();
  }
}