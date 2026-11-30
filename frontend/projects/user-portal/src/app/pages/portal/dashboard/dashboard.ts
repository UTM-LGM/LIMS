import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

interface ActionNotification {
  id: number;
  referenceNumber: string;
  module: 'Payment' | 'Registration' | 'Inquiry / Get Quote' | 'Status';
  actionText: string;
  dueDate: string;
  smartButtonLabel: string;
  targetRoute: string;
}

interface CompletedReportItem {
  reportNo: string;
  referenceNo: string;
  sampleType: string;
  testParameter: string;
  issuedDate: string;
  amendmentStatus?: 'None' | 'Amendment Requested';
}

@Component({
  selector: 'app-dashboard',
  imports: [FormsModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard {
  constructor(private router: Router) {}

  notifications: ActionNotification[] = [
    {
      id: 1,
      referenceNumber: 'GSB/001',
      module: 'Payment',
      actionText: 'Invoice Complete, Please make payment',
      dueDate: '05/12/2026',
      smartButtonLabel: 'Make Payment',
      targetRoute: '/portal/payment'
    },
    {
      id: 2,
      referenceNumber: 'LGM2026-REQ002',
      module: 'Registration',
      actionText: 'Supporting Safety Data Sheet (SDS) document required before testing',
      dueDate: '03/12/2026',
      smartButtonLabel: 'Upload Document',
      targetRoute: '/portal/registration'
    },
    {
      id: 3,
      referenceNumber: 'QT-GTACR-2026-098',
      module: 'Inquiry / Get Quote',
      actionText: 'Quotation generated and ready for sample registration confirmation',
      dueDate: '30/12/2026',
      smartButtonLabel: 'Proceed Registration',
      targetRoute: '/portal/registration'
    }
  ];

  completedReports: CompletedReportItem[] = [
    {
      reportNo: 'TR-GTACR-2026-0891',
      referenceNo: 'LGM2026-REQ001',
      sampleType: 'Glove',
      testParameter: 'Extractable Protein Content (ASTM D5712) & Powder Residue (ASTM D6124)',
      issuedDate: '30/11/2026',
      amendmentStatus: 'None'
    },
    {
      reportNo: 'TR-GTACR-2026-0845',
      referenceNo: 'GSB/001',
      sampleType: 'Natural Rubber Latex',
      testParameter: 'Total Solids Content (ISO 124) & Dry Rubber Content (ISO 126)',
      issuedDate: '24/11/2026',
      amendmentStatus: 'None'
    }
  ];

  // Kawalan modal/panel Report Amendment Request
  selectedReportForAmendment: CompletedReportItem | null = null;
  amendmentReason = '';
  amendmentError = '';
  toastMessage = '';

  // Apabila Smart Button ditekan, notifikasi terus dibuang (action taken) dan navigasi ke modul berkaitan
  handleSmartAction(item: ActionNotification) {
    this.notifications = this.notifications.filter((n) => n.id !== item.id);
    this.router.navigate([item.targetRoute]);
  }

  downloadReportPdf(report: CompletedReportItem) {
    this.showToast(`Downloading certified PDF report: ${report.reportNo}.pdf`);
  }

  openAmendmentModal(report: CompletedReportItem) {
    this.selectedReportForAmendment = report;
    this.amendmentReason = '';
    this.amendmentError = '';
  }

  closeAmendmentModal() {
    this.selectedReportForAmendment = null;
    this.amendmentReason = '';
    this.amendmentError = '';
  }

  submitAmendmentRequest() {
    if (!this.amendmentReason.trim()) {
      this.amendmentError = 'Please enter the reason for report amendment before submitting.';
      return;
    }

    if (this.selectedReportForAmendment) {
      this.selectedReportForAmendment.amendmentStatus = 'Amendment Requested';
      const repNo = this.selectedReportForAmendment.reportNo;
      this.closeAmendmentModal();
      this.showToast(`Report amendment request for ${repNo} has been submitted to MRB Technical Signatory.`);
    }
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    setTimeout(() => (this.toastMessage = ''), 6000);
  }
}