import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';

interface TestCatalogItem {
  id: number;
  parameter: string;
  testMethod: string;
  sampleType: string;
  chargeRM: number;
  chargeUSD: number;
  selected?: boolean;
}

interface InquiryRow {
  parameter: string;
  testMethod: string;
  chargeRM: number;
  chargeUSD: number;
  qty: number;
}

@Component({
  selector: 'app-inquiry',
  imports: [FormsModule, DecimalPipe],
  templateUrl: './inquiry.html',
  styleUrl: './inquiry.css'
})
export class Inquiry {
  constructor(private router: Router) { }

  // Kawalan paparan: false = 5.1 Main Page, true = 5.1.2 Quotation Review
  isReviewMode = false;

  services = [
    'Testing & Calib.',
    'Product Cert',
    'Proficiency Testing',
    'Reference Material',
    'Lab Inspectorate',
    'Consultancy'
  ];
  selectedService = 'Testing & Calib.';

  sampleTypes = [
    'Glove',
    'Natural Rubber Latex',
    'Standard Malaysian Rubber (SMR)',
    'Rubber Compound',
    'Tyre & Automotive',
    'Others'
  ];
  selectedSampleType = 'Glove';

  // Simulasi pengguna tempatan (RM, tiada Handling Charge) vs luar negara (USD + USD 25 Handling Charge)
  isOverseasUser = true;
  readonly handlingChargeUSD = 25;

  inquiryRows: InquiryRow[] = [];

  othersSpecify = '';
  selectedFileName = '';
  toastMessage = '';

  // Modal Item Lookup (5.1.1)
  isLookupOpen = false;
  lookupFilter = {
    parameter: '',
    testMethod: '',
    sampleType: ''
  };

  catalogItems: TestCatalogItem[] = [
    { id: 1, parameter: 'Extractable protein', testMethod: 'ASTM D5712', sampleType: 'Glove', chargeRM: 320, chargeUSD: 120 },
    { id: 2, parameter: 'Powder Content Test', testMethod: 'ASTM D6124', sampleType: 'Glove', chargeRM: 150, chargeUSD: 85 },
    { id: 3, parameter: 'Tensile Strength & Elongation at Break', testMethod: 'ASTM D412 / ISO 37', sampleType: 'Glove', chargeRM: 180, chargeUSD: 95 },
    { id: 4, parameter: 'Watertightness (Freedom from Holes)', testMethod: 'ASTM D5151 / EN 455-1', sampleType: 'Glove', chargeRM: 210, chargeUSD: 105 },
    { id: 5, parameter: 'Chemical Permeation Resistance', testMethod: 'ASTM F739 / EN 16523-1', sampleType: 'Glove', chargeRM: 650, chargeUSD: 290 },
    { id: 6, parameter: 'Total Solids Content (TSC)', testMethod: 'ISO 124', sampleType: 'Natural Rubber Latex', chargeRM: 95, chargeUSD: 45 },
    { id: 7, parameter: 'Dry Rubber Content (DRC)', testMethod: 'ISO 126', sampleType: 'Natural Rubber Latex', chargeRM: 110, chargeUSD: 50 },
    { id: 8, parameter: 'Mooney Viscosity ML (1+4) 100°C', testMethod: 'ISO 289-1', sampleType: 'Standard Malaysian Rubber (SMR)', chargeRM: 140, chargeUSD: 65 }
  ];

  filteredCatalog: TestCatalogItem[] = [];

  // Data Skrin 5.1.2 Quotation Generation (Review)
  quoteCustomer = {
    attn: '',
    email: '',
    telephone: '',
    useProfileAddress: false,
    addressLine1: '',
    addressLine2: '',
    addressLine3: '',
    addressLine4: ''
  };

  termsAgreed = false;
  isQuoteAccepted = false;

  // Profil berdaftar simulasi (untuk auto-fill)
  registeredProfile = {
    attn: 'Mohd Khairul Hisham',
    email: 'mkh@rubbertech.com.my',
    telephone: '+60 12-345 6789',
    addressLine1: 'Lot 42, Kawasan Perindustrian Sungai Buloh',
    addressLine2: 'Jalan Teknologi 3/5, Taman Sains Selangor',
    addressLine3: '47000 Sungai Buloh',
    addressLine4: 'Selangor, Malaysia'
  };

  // Data Tambahan untuk 5.1.3 Official Quotation Template
  quotationNo = 'G-TACR/MAAS/2026/098';
  quotationDate = new Date().toLocaleDateString('en-GB'); // format DD/MM/YYYY
  companyName = 'Ansell SA';
  vatNo = 'VAT NR FR54319608709';
  testingTerm = '-';
  customerRef = `Email ${new Date().toLocaleDateString('en-GB')}`;

  get currencyLabel(): string {
    return this.isOverseasUser ? 'USD' : 'RM';
  }

  get subtotalItems(): number {
    return this.inquiryRows.reduce(
      (sum, item) => sum + (this.isOverseasUser ? item.chargeUSD : item.chargeRM) * item.qty,
      0
    );
  }

  get grandTotal(): number {
    if (this.inquiryRows.length === 0) return 0;
    return this.isOverseasUser
      ? this.subtotalItems + this.handlingChargeUSD
      : this.subtotalItems;
  }

  get isOutOfScope(): boolean {
    return this.othersSpecify.trim().length > 0 || this.selectedSampleType === 'Others';
  }

  get isWithinScope(): boolean {
    return this.inquiryRows.length > 0 && !this.isOutOfScope;
  }

  selectService(service: string) {
    this.selectedService = service;
  }

  openLookupModal() {
    this.lookupFilter = {
      parameter: '',
      testMethod: '',
      sampleType: this.selectedSampleType === 'Others' ? '' : this.selectedSampleType
    };
    this.searchCatalog();
    this.isLookupOpen = true;
  }

  closeLookupModal() {
    this.isLookupOpen = false;
  }

  searchCatalog() {
    const p = this.lookupFilter.parameter.trim().toLowerCase();
    const m = this.lookupFilter.testMethod.trim().toLowerCase();
    const s = this.lookupFilter.sampleType;

    this.filteredCatalog = this.catalogItems
      .filter((item) => {
        const matchParam = !p || item.parameter.toLowerCase().includes(p);
        const matchMethod = !m || item.testMethod.toLowerCase().includes(m);
        const matchSample = !s || item.sampleType === s;
        return matchParam && matchMethod && matchSample;
      })
      .map((item) => ({ ...item, selected: false }));
  }

  resetLookupFilters() {
    this.lookupFilter = { parameter: '', testMethod: '', sampleType: '' };
    this.searchCatalog();
  }

  addSelectedItems() {
    const chosen = this.filteredCatalog.filter((item) => item.selected);
    for (const item of chosen) {
      const existing = this.inquiryRows.find(
        (r) => r.parameter === item.parameter && r.testMethod === item.testMethod
      );
      if (existing) {
        existing.qty += 1;
      } else {
        this.inquiryRows.push({
          parameter: item.parameter,
          testMethod: item.testMethod,
          chargeRM: item.chargeRM,
          chargeUSD: item.chargeUSD,
          qty: 1
        });
      }
    }
    this.closeLookupModal();
  }

  removeRow(index: number) {
    this.inquiryRows.splice(index, 1);
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selectedFileName = input.files[0].name;
    }
  }

  sendInquiry() {
    if (!this.isOutOfScope) return;
    this.showToast('Your Inquiry successfully send. Please expect reply within 7 working days');
  }

  // Beralih ke Skrin 5.1.2 Quotation Generation (Review)
  getQuote() {
    if (!this.isWithinScope) return;
    this.isQuoteAccepted = false;
    this.termsAgreed = false;
    this.isReviewMode = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Kembali ke Skrin 5.1 (← Change Parameters)
  backToParameters() {
    this.isReviewMode = false;
  }

  toggleProfileAddress() {
    if (this.quoteCustomer.useProfileAddress) {
      if (!this.quoteCustomer.attn) this.quoteCustomer.attn = this.registeredProfile.attn;
      if (!this.quoteCustomer.email) this.quoteCustomer.email = this.registeredProfile.email;
      if (!this.quoteCustomer.telephone) this.quoteCustomer.telephone = this.registeredProfile.telephone;
      this.quoteCustomer.addressLine1 = this.registeredProfile.addressLine1;
      this.quoteCustomer.addressLine2 = this.registeredProfile.addressLine2;
      this.quoteCustomer.addressLine3 = this.registeredProfile.addressLine3;
      this.quoteCustomer.addressLine4 = this.registeredProfile.addressLine4;
    } else {
      this.quoteCustomer.addressLine1 = '';
      this.quoteCustomer.addressLine2 = '';
      this.quoteCustomer.addressLine3 = '';
      this.quoteCustomer.addressLine4 = '';
    }
  }

  agreeAndProceed() {
    if (!this.termsAgreed) return;
    this.isQuoteAccepted = true;
    this.showToast('Quotation accepted! Print function is now enabled. Proceeding to Sample Registration...');
  }

  printQuotation() {
    if (!this.isQuoteAccepted) return;
    window.print();
  }

  emailQuotation() {
    this.showToast('Quotation has been successfully sent to your email');
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    setTimeout(() => (this.toastMessage = ''), 6000);
  }
}