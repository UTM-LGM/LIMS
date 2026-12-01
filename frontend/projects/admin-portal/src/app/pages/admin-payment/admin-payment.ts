import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';

interface NewPaymentQueueItem {
  invoiceNo: string;
  registrationNo: string;
  testCertNo: string;
  laboratory: string;
  paymentDate: string;
  distributed: boolean;
}

interface PaymentMonitoringRow {
  selected: boolean;
  invoiceRef: string;
  invoiceDate: string;
  companyName: string;
  reportCertRefNo: string;
  registrationNo: string;
  laboratory: string;
  totalBillAmount: number;
  statusBilling: 'Paid' | 'Pending';
  ageingStatus: '<10 Days' | '10-20 Days' | '21-29 Days' | '>30 Days';
  paymentDate: string;
  defaultEmail: string;
}

interface EmailLogEntry {
  timestamp: string;
  invoiceRef: string;
  recipient: string;
  actionType: 'Payment Reminder' | 'Resend Invoice';
}

@Component({
  selector: 'app-admin-payment',
  imports: [FormsModule, DecimalPipe],
  templateUrl: './admin-payment.html',
  styleUrl: './admin-payment.css'
})
export class AdminPayment {
  // Bahagian 1: New Payment & Distribute to Supervisor Module
  newPaymentDate = new Date().toISOString().split('T')[0];

  newPayments: NewPaymentQueueItem[] = [
    {
      invoiceNo: 'RIV2601756',
      registrationNo: 'LGM2026-REQ001',
      testCertNo: 'AGR/RF/2607/0424-0426',
      laboratory: 'Agroanalytical',
      paymentDate: '2026-12-01',
      distributed: false
    },
    {
      invoiceNo: 'RIV2601760',
      registrationNo: 'LGM2026-REQ004',
      testCertNo: 'PTL/RF/2607/0511-0426',
      laboratory: 'Physical Testing Laboratory (PTL)',
      paymentDate: '2026-12-01',
      distributed: false
    }
  ];

  // Bahagian 2: Payment Monitoring Search, Sort & Column Visibility
  searchInvoice = '';
  searchCustomer = '';
  searchRegistration = '';

  sortColumn: keyof PaymentMonitoringRow = 'invoiceRef';
  sortDirection: 'asc' | 'desc' = 'asc';

  showColumnMenu = false;
  visibleCols = {
    invoiceDate: true,
    companyName: true,
    reportCertRefNo: true,
    registrationNo: true,
    laboratory: true,
    totalBillAmount: true,
    statusBilling: true,
    ageingStatus: true,
    paymentDate: true
  };

  monitoringRecords: PaymentMonitoringRow[] = [
    {
      selected: false,
      invoiceRef: 'RIV2601756',
      invoiceDate: '30/11/2026',
      companyName: 'RubberTech Manufacturing Sdn Bhd',
      reportCertRefNo: 'AGR/RF/2607/0424-0426',
      registrationNo: 'LGM2026-REQ001',
      laboratory: 'Agroanalytical',
      totalBillAmount: 470.00,
      statusBilling: 'Paid',
      ageingStatus: '<10 Days',
      paymentDate: '01/12/2026',
      defaultEmail: 'mkh@rubbertech.com.my'
    },
    {
      selected: false,
      invoiceRef: 'RIV2601742',
      invoiceDate: '14/11/2026',
      companyName: 'Ansell SA',
      reportCertRefNo: 'PRO/CP/2607/0390-0407',
      registrationNo: 'LGM2026-REQ003',
      laboratory: 'Chemical & Latex Laboratory (CLL)',
      totalBillAmount: 2160.00,
      statusBilling: 'Pending',
      ageingStatus: '10-20 Days',
      paymentDate: '-',
      defaultEmail: 'xana.schoubben@ansell.com'
    },
    {
      selected: false,
      invoiceRef: 'RIV2601698',
      invoiceDate: '28/10/2026',
      companyName: 'Top Glove Medical Supplies',
      reportCertRefNo: 'PTL/RF/2607/0310-0401',
      registrationNo: 'LGM2026-REQ008',
      laboratory: 'Physical Testing Laboratory (PTL)',
      totalBillAmount: 1580.00,
      statusBilling: 'Pending',
      ageingStatus: '>30 Days',
      paymentDate: '-',
      defaultEmail: 'accounts@topglove-med.com.my'
    }
  ];

  // Action Buttons: Send Payment Reminder, Resend Invoice & Email Notification Log
  additionalEmailInput = '';
  emailLogs: EmailLogEntry[] = [
    {
      timestamp: '30/11/2026, 09:15 AM',
      invoiceRef: 'RIV2601698',
      recipient: 'accounts@topglove-med.com.my',
      actionType: 'Payment Reminder'
    }
  ];

  toastMessage = '';
  errorMessage = '';

  distributeToLab(item: NewPaymentQueueItem) {
    item.distributed = true;
    const match = this.monitoringRecords.find((r) => r.invoiceRef === item.invoiceNo);
    if (match) {
      match.statusBilling = 'Paid';
      match.paymentDate = item.paymentDate || this.newPaymentDate;
    }
    this.showToast(
      `Request ${item.registrationNo} logged to Supervisor Module (${item.laboratory}). Customer & Admin status updated to "Awaiting Testing Queue".`
    );
  }

  get filteredAndSortedRecords(): PaymentMonitoringRow[] {
    const qInv = this.searchInvoice.trim().toLowerCase();
    const qCust = this.searchCustomer.trim().toLowerCase();
    const qReg = this.searchRegistration.trim().toLowerCase();

    const filtered = this.monitoringRecords.filter((row) => {
      const mInv = !qInv || row.invoiceRef.toLowerCase().includes(qInv);
      const mCust = !qCust || row.companyName.toLowerCase().includes(qCust);
      const mReg = !qReg || row.registrationNo.toLowerCase().includes(qReg);
      return mInv && mCust && mReg;
    });

    return [...filtered].sort((a, b) => {
      const valA = a[this.sortColumn];
      const valB = b[this.sortColumn];
      if (valA < valB) return this.sortDirection === 'asc' ? -1 : 1;
      if (valA > valB) return this.sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }

  toggleSort(col: keyof PaymentMonitoringRow) {
    if (this.sortColumn === col) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = col;
      this.sortDirection = 'asc';
    }
  }

  resetFilters() {
    this.searchInvoice = '';
    this.searchCustomer = '';
    this.searchRegistration = '';
  }

  toggleSelectAll(event: Event) {
    const checked = (event.target as HTMLInputElement).checked;
    this.filteredAndSortedRecords.forEach((r) => (r.selected = checked));
  }

  sendPaymentReminder() {
    this.errorMessage = '';
    const selected = this.monitoringRecords.filter((r) => r.selected);
    if (selected.length === 0) {
      this.errorMessage = 'Please select at least one row using the checkbox before sending a payment reminder.';
      return;
    }

    const now = new Date().toLocaleString('en-GB');
    selected.forEach((row) => {
      const targetEmail = this.additionalEmailInput.trim() || row.defaultEmail;
      this.emailLogs.unshift({
        timestamp: now,
        invoiceRef: row.invoiceRef,
        recipient: targetEmail,
        actionType: 'Payment Reminder'
      });
    });

    this.showToast(`Payment reminder sent for ${selected.length} invoice(s) and logged below.`);
  }

  resendInvoice() {
    this.errorMessage = '';
    const selected = this.monitoringRecords.filter((r) => r.selected);
    if (selected.length === 0) {
      this.errorMessage = 'Please select at least one invoice row to resend.';
      return;
    }

    const now = new Date().toLocaleString('en-GB');
    selected.forEach((row) => {
      const targetEmail = this.additionalEmailInput.trim() || row.defaultEmail;
      this.emailLogs.unshift({
        timestamp: now,
        invoiceRef: row.invoiceRef,
        recipient: targetEmail,
        actionType: 'Resend Invoice'
      });
    });

    this.showToast(
      `Invoice(s) resent to ${this.additionalEmailInput.trim() || 'registered Person in Charge'} and recorded in Email Notification Log.`
    );
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    setTimeout(() => (this.toastMessage = ''), 7000);
  }
}