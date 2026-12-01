import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';

interface CustomerInquiryRecord {
  inquiryNo: string;
  inquiryDate: string;
  registeredUserId: string;
  customerName: string;
  companyName: string;
  email: string;
  address: string;
  requestedScope: string;
  attachmentName: string;
  status: 'Pending Review' | 'Quoted (In-Scope)' | 'Declined (Out of Scope)';
}

interface QuoteLineItem {
  parameter: string;
  testMethod: string;
  unitPriceRM: number;
  qty: number;
}

@Component({
  selector: 'app-admin-inquiry',
  imports: [FormsModule, DecimalPipe],
  templateUrl: './admin-inquiry.html',
  styleUrl: './admin-inquiry.css'
})
export class AdminInquiry {
  inquiries: CustomerInquiryRecord[] = [
    {
      inquiryNo: 'INQ-MRB-2026-0142',
      inquiryDate: '30/11/2026',
      registeredUserId: 'MKH',
      customerName: 'Mohd Khairul Hisham',
      companyName: 'RubberTech Manufacturing Sdn Bhd',
      email: 'mkh@rubbertech.com.my',
      address: 'Lot 42, Kawasan Perindustrian Sungai Buloh, 47000 Sungai Buloh, Selangor',
      requestedScope: 'Requesting Extractable Protein Content and Powder Residue testing for Nitrile Examination Gloves (Batch #B2026-11A).',
      attachmentName: 'Sample_Spec_Sheet_Gloves.pdf',
      status: 'Pending Review'
    },
    {
      inquiryNo: 'INQ-MRB-2026-0145',
      inquiryDate: '01/12/2026',
      registeredUserId: 'XENA01',
      customerName: 'Ms. Xena Schoubben',
      companyName: 'Ansell SA',
      email: 'xana.schoubben@ansell.com',
      address: '1 Avenue des Beguines – BP 68441, 95800 Cergy Pontoise Cedex, France',
      requestedScope: 'Heavy metal migration test on surgical stainless steel instruments.',
      attachmentName: 'Instrument_Photo_01.jpg',
      status: 'Pending Review'
    }
  ];

  selectedInquiry: CustomerInquiryRecord = this.inquiries[0];
  scopeDecision: 'IN_SCOPE' | 'OUT_OF_SCOPE' = 'IN_SCOPE';

  // Mesej rasmi Out of Scope mengikut SRS 6.1.1
  readonly outOfScopeMessage =
    'Thank you for your inquiry. Upon review, we regret to inform you that your request is not within our scope of services. Therefore, we are unable to process it further. If you have any questions, please contact our support team.';

  // Pilihan parameter sedia ada & borang sebut harga untuk In-Scope
  quotationNumber = 'G-TACR/MAAS/2026/104';
  availableParameters = [
    { parameter: 'Extractable Protein Content', method: 'ASTM D5712', price: 320.00 },
    { parameter: 'Powder-Free Residue Test', method: 'ASTM D6124', price: 150.00 },
    { parameter: 'Tensile Strength & Elongation at Break', method: 'ASTM D412', price: 180.00 },
    { parameter: 'Watertightness (Freedom from Holes)', method: 'ASTM D5151', price: 210.00 },
    { parameter: 'Mooney Viscosity ML (1+4) 100°C', method: 'ISO 289-1', price: 195.00 }
  ];

  selectedCatalogIdx = 0;
  quoteItems: QuoteLineItem[] = [
    { parameter: 'Extractable Protein Content', testMethod: 'ASTM D5712', unitPriceRM: 320.00, qty: 1 }
  ];

  showAttachmentPreview = false;
  toastMessage = '';

  selectInquiry(item: CustomerInquiryRecord) {
    this.selectedInquiry = item;
    this.scopeDecision = item.status === 'Declined (Out of Scope)' ? 'OUT_OF_SCOPE' : 'IN_SCOPE';
    this.showAttachmentPreview = false;
  }

  addCatalogParameter() {
    const picked = this.availableParameters[this.selectedCatalogIdx];
    if (picked) {
      this.quoteItems.push({
        parameter: picked.parameter,
        testMethod: picked.method,
        unitPriceRM: picked.price,
        qty: 1
      });
    }
  }

  addManualRow() {
    this.quoteItems.push({ parameter: '', testMethod: '', unitPriceRM: 0, qty: 1 });
  }

  removeQuoteRow(idx: number) {
    this.quoteItems.splice(idx, 1);
  }

  get quotationTotalRM(): number {
    return this.quoteItems.reduce((sum, r) => sum + (r.unitPriceRM || 0) * (r.qty || 0), 0);
  }

  submitDecision() {
    if (this.scopeDecision === 'OUT_OF_SCOPE') {
      this.selectedInquiry.status = 'Declined (Out of Scope)';
      this.showToast(
        `Out of Scope notice sent via email (${this.selectedInquiry.email}) and posted to Client Dashboard.`
      );
    } else {
      this.selectedInquiry.status = 'Quoted (In-Scope)';
      this.showToast(
        `Quotation ${this.quotationNumber} generated, customer notified of testing availability, and linked to Customer Registration module.`
      );
    }
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    setTimeout(() => (this.toastMessage = ''), 7000);
  }
}