import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';

interface CompanyProfile {
  company: string;
  address: string;
  email: string;
  attention: string;
  aging: {
    less10: number;
    days11to20: number;
    days21to30: number;
    over30: number;
  };
}

interface RequestDetailRow {
  serviceParameter: string;
  testMethod: string;
  unitPrice: number;
  quantity: number;
  testItemDescription: string;
}

@Component({
  selector: 'app-admin-registration',
  imports: [FormsModule, DecimalPipe],
  templateUrl: './admin-registration.html',
  styleUrl: './admin-registration.css'
})
export class AdminRegistration {
  isManualMode = false;
  registrationNumber = 'LGM2026-REQ001';

  // Pangkalan data simulasi carian syarikat (Company Details Lookup)
  companyDirectory: CompanyProfile[] = [
    {
      company: 'RubberTech Manufacturing Sdn Bhd',
      address: 'Lot 42, Kawasan Perindustrian Sungai Buloh, 47000 Sungai Buloh, Selangor',
      email: 'mkh@rubbertech.com.my',
      attention: 'Mohd Khairul Hisham',
      aging: { less10: 450.00, days11to20: 0, days21to30: 1200.00, over30: 0 }
    },
    {
      company: 'Ansell SA',
      address: '1 Avenue des Beguines – BP 68441, 95800 Cergy Pontoise Cedex, France',
      email: 'xana.schoubben@ansell.com',
      attention: 'Ms. Xena Schoubben',
      aging: { less10: 0, days11to20: 850.00, days21to30: 0, over30: 2400.00 }
    }
  ];

  showCompanyLookupModal = false;
  companySearchQuery = '';
  showAgeingSummary = false;

  // Service Applicant Details
  applicant = {
    company: this.companyDirectory[0].company,
    address: this.companyDirectory[0].address,
    email: this.companyDirectory[0].email,
    attention: this.companyDirectory[0].attention,
    aging: { ...this.companyDirectory[0].aging },
    newInvoiceNumber: '',
    customerReference: 'PO-2026-8841'
  };

  // Assigned Laboratory
  laboratories = [
    'Agroanalytical',
    'Physical Testing Laboratory (PTL)',
    'Chemical & Latex Laboratory (CLL)',
    'Metrology & Calibration Laboratory (MCL)'
  ];

  parameterGroups = [
    'Glove / Extractable Protein & Powder',
    'Natural Rubber Latex / DRC & TSC',
    'Standard Malaysian Rubber (SMR) / Mooney Viscosity',
    'Calibration / Force & Temperature'
  ];

  assignment = {
    laboratory: 'Agroanalytical',
    materialInstrumentParam: 'Glove / Extractable Protein & Powder',
    requestCategory: 'Commercial' as 'Commercial' | 'Research (MRB)',
    generatedReportRefNo: 'AGR/RF/2607/0424-0426'
  };

  // Request Details
  requestRows: RequestDetailRow[] = [
    {
      serviceParameter: 'Extractable Protein Content (Chemical)',
      testMethod: 'ASTM D5712',
      unitPrice: 320.00,
      quantity: 1,
      testItemDescription: 'Nitrile Examination Gloves (Powder-Free, Blue, Size M) - 8 pcs'
    },
    {
      serviceParameter: 'Powder-Free Residue Test (Chemical)',
      testMethod: 'ASTM D6124',
      unitPrice: 150.00,
      quantity: 1,
      testItemDescription: 'Nitrile Examination Gloves (Powder-Free, Blue, Size M) - 8 pcs'
    }
  ];

  uploadedFileName = 'Requisition_Signed_PO8841.pdf';
  decisionChoice: 'Accepted' | 'Decline' | '' = '';
  isAcceptedSaved = false;

  // Data untuk 6.2.2 Acknowledgement Sticker Label
  stickerData = {
    batchNo: 'B2026-11A',
    recDate: '31/7/2026',
    ackDate: new Date().toLocaleDateString('en-GB'),
    remarks: 'Sample received in good condition'
  };

  toastMessage = '';
  errorMessage = '';

  get totalAgingAmount(): number {
    const a = this.applicant.aging;
    return a.less10 + a.days11to20 + a.days21to30 + a.over30;
  }

  get totalRequestAmount(): number {
    return this.requestRows.reduce((sum, r) => sum + r.unitPrice * r.quantity, 0);
  }

  get filteredCompanies(): CompanyProfile[] {
    const q = this.companySearchQuery.trim().toLowerCase();
    if (!q) return this.companyDirectory;
    return this.companyDirectory.filter(
      (c) => c.company.toLowerCase().includes(q) || c.attention.toLowerCase().includes(q)
    );
  }

  selectCompanyFromLookup(comp: CompanyProfile) {
    this.applicant.company = comp.company;
    this.applicant.address = comp.address;
    this.applicant.email = comp.email;
    this.applicant.attention = comp.attention;
    this.applicant.aging = { ...comp.aging };
    this.showCompanyLookupModal = false;
  }

  generateReportRefNumber() {
    const rand = Math.floor(1000 + Math.random() * 9000);
    this.assignment.generatedReportRefNo = `AGR/RF/2607/${rand}-0426`;
    this.showToast(`Generated Report/Certificate Reference No: ${this.assignment.generatedReportRefNo}`);
  }

  onFileUpload(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.uploadedFileName = input.files[0].name;
    }
  }

  viewUploadedFile() {
    this.showToast(`Opening attached document: ${this.uploadedFileName}`);
  }

  // Action Button Line 1: Save
  saveDecision() {
    this.errorMessage = '';
    if (!this.decisionChoice) {
      this.errorMessage = 'Please select either Accepted or Decline checkbox before clicking Save.';
      return;
    }

    if (this.decisionChoice === 'Decline') {
      this.isAcceptedSaved = false;
      this.showToast(
        `Request ${this.registrationNumber} marked as DECLINED. Automated email notification sent to ${this.applicant.email}.`
      );
    } else {
      this.isAcceptedSaved = true;
      this.showToast(
        `Request ${this.registrationNumber} ACCEPTED & saved. Invoice and Acknowledgement buttons are now active.`
      );
    }
  }

  // Action Button Line 2 (Aktif selepas Accepted & Save)
  generateInvoice() {
    this.applicant.newInvoiceNumber = 'INV-LGM-2026-00425';
    this.showToast(`Official Invoice generated: ${this.applicant.newInvoiceNumber}`);
  }

  sendInvoice() {
    if (!this.applicant.newInvoiceNumber) {
      this.errorMessage = 'Please click Generate Invoice first before sending.';
      return;
    }
    this.errorMessage = '';
    this.showToast(`Invoice ${this.applicant.newInvoiceNumber} sent to ${this.applicant.email} and Customer Payment module.`);
  }

  acknowledgeRequest() {
    this.showToast(
      `Acknowledgement email sent to ${this.applicant.email} containing Ref: ${this.assignment.generatedReportRefNo}, Lab: ${this.assignment.laboratory}, Acceptance Date: ${this.stickerData.ackDate}.`
    );
  }

  printLabel() {
    window.print();
  }

  updateRecord() {
    this.showToast(`Registration record ${this.registrationNumber} updated successfully.`);
  }

  resetForm() {
    this.isManualMode = true;
    this.registrationNumber = 'LGM2026-MAN009';
    this.applicant = {
      company: '',
      address: '',
      email: '',
      attention: '',
      aging: { less10: 0, days11to20: 0, days21to30: 0, over30: 0 },
      newInvoiceNumber: '',
      customerReference: ''
    };
    this.decisionChoice = '';
    this.isAcceptedSaved = false;
    this.showToast('Form reset for Manual New Request Registration.');
  }

  cancelRequest() {
    this.showToast(`Request ${this.registrationNumber} has been cancelled.`);
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    setTimeout(() => (this.toastMessage = ''), 7000);
  }

  showInvoiceModal = false;
  printMode: 'STICKER' | 'INVOICE' = 'STICKER';

  openInvoiceTemplate() {
    if (!this.applicant.newInvoiceNumber) {
      this.applicant.newInvoiceNumber = 'RIV2601756';
    }
    this.showInvoiceModal = true;
  }

  printOfficialInvoice() {
    this.printMode = 'INVOICE';
    setTimeout(() => window.print(), 100);
  }
}