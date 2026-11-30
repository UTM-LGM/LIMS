import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';

interface ChargeItem {
  testParameter: string;
  testMethod: string;
  quantity: number;
  unitPriceRM: number;
}

interface InvoiceRecord {
  invoiceNo: string;
  labRefNo: string;
  testReportNo: string;
  invoiceDate: string;
  sstApplicable: boolean;
  selected: boolean;
  items: ChargeItem[];
}

@Component({
  selector: 'app-payment',
  imports: [FormsModule, DecimalPipe],
  templateUrl: './payment.html',
  styleUrl: './payment.css'
})
export class Payment {
  constructor(private router: Router) {}

  invoices: InvoiceRecord[] = [
    {
      invoiceNo: 'INV-LGM-2026-00412',
      labRefNo: 'LGM2026-REQ001',
      testReportNo: 'TR-GTACR-2026-0891',
      invoiceDate: '30/11/2026',
      sstApplicable: true,
      selected: true,
      items: [
        { testParameter: 'Extractable Protein Content', testMethod: 'ASTM D5712', quantity: 1, unitPriceRM: 320.00 },
        { testParameter: 'Powder-Free Residue Test', testMethod: 'ASTM D6124', quantity: 1, unitPriceRM: 150.00 }
      ]
    },
    {
      invoiceNo: 'INV-LGM-2026-00418',
      labRefNo: 'LGM2026-REQ004',
      testReportNo: 'TR-GTACR-2026-0905',
      invoiceDate: '01/12/2026',
      sstApplicable: false,
      selected: false,
      items: [
        { testParameter: 'Tensile Strength & Elongation at Break', testMethod: 'ASTM D412 / ISO 37', quantity: 2, unitPriceRM: 180.00 },
        { testParameter: 'Watertightness (Freedom from Holes)', testMethod: 'ASTM D5151 / EN 455-1', quantity: 1, unitPriceRM: 210.00 }
      ]
    }
  ];

  // Pilihan kaedah pembayaran: 'epg' | 'bank_transfer'
  paymentMethod: 'epg' | 'bank_transfer' = 'epg';

  // Medan muat naik bukti bayaran untuk Bank Transfer (pengesahan UKA)
  bankTransferDetails = {
    referenceNo: '',
    paymentDate: new Date().toISOString().split('T')[0],
    receiptFileName: ''
  };

  toastMessage = '';
  errorMessage = '';

  get selectedInvoices(): InvoiceRecord[] {
    return this.invoices.filter((inv) => inv.selected);
  }

  get activeChargeRows(): ChargeItem[] {
    return this.selectedInvoices.flatMap((inv) => inv.items);
  }

  get subtotalRM(): number {
    return this.activeChargeRows.reduce((sum, item) => sum + item.quantity * item.unitPriceRM, 0);
  }

  get sstAmountRM(): number {
    return this.selectedInvoices.reduce((sum, inv) => {
      if (!inv.sstApplicable) return sum;
      const invSub = inv.items.reduce((s, it) => s + it.quantity * it.unitPriceRM, 0);
      return sum + invSub * 0.08;
    }, 0);
  }

  get totalAmountDueRM(): number {
    return this.subtotalRM + this.sstAmountRM;
  }

  selectPaymentMethod(method: 'epg' | 'bank_transfer') {
    this.paymentMethod = method;
    this.errorMessage = '';
  }

  onReceiptSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.bankTransferDetails.receiptFileName = input.files[0].name;
      this.errorMessage = '';
    }
  }

  proceedToPay() {
    this.errorMessage = '';

    if (this.selectedInvoices.length === 0) {
      this.errorMessage = 'Please select at least one invoice from the summary grid above.';
      return;
    }

    if (this.paymentMethod === 'epg') {
      this.toastMessage = `Redirecting to official LGM e-Payment Gateway (ePG) for RM ${this.totalAmountDueRM.toFixed(2)}...`;
      setTimeout(() => (this.toastMessage = ''), 6000);
    } else {
      if (!this.bankTransferDetails.referenceNo.trim() || !this.bankTransferDetails.receiptFileName) {
        this.errorMessage = 'Please enter the Bank Transfer Reference No. and upload your payment slip for UKA verification.';
        return;
      }
      this.toastMessage = `Payment slip (${this.bankTransferDetails.receiptFileName}) uploaded successfully. Pending payment confirmation by UKA.`;
      setTimeout(() => (this.toastMessage = ''), 6000);
    }
  }

  cancelBilling() {
    this.router.navigate(['/portal/inquiry']);
  }
}