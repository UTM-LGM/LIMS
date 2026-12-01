import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

interface AdminActionNotification {
  id: number;
  referenceNo: string;
  module: 'Payment' | 'Inquiry' | 'Registration' | 'Status';
  actionText: string;
  dueDate: string;
  smartBtnLabel: string;
  smartRoute: string;
}

interface FinishedTestReport {
  reportNo: string;
  registrationNo: string;
  companyName: string;
  laboratory: string;
  parameterSummary: string;
  issuedDate: string;
  pdfFileName: string;
}

interface AmendmentRequestItem {
  requestId: string;
  reportNo: string;
  companyName: string;
  customerEmail: string;
  submittedDate: string;
  customerReason: string;
  adminReviewNote: string;
  decisionStatus: 'Pending Review' | 'Accepted (Re-Assigned to Supervisor)' | 'Declined (Customer Notified)';
}

@Component({
  selector: 'app-admin-dashboard',
  imports: [FormsModule, RouterLink],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.css'
})
export class AdminDashboard {
  // 1. Notification Table with Action to be Taken (SRS 6.5.1)
  notifications: AdminActionNotification[] = [
    {
      id: 1,
      referenceNo: 'GSB/P/001',
      module: 'Payment',
      actionText: 'Payment Received, Distribute Sample',
      dueDate: '02/12/2026',
      smartBtnLabel: 'Distribute Sample →',
      smartRoute: '/payment'
    },
    {
      id: 2,
      referenceNo: 'GSB/I/005',
      module: 'Inquiry',
      actionText: 'New Inquiry received',
      dueDate: '03/12/2026',
      smartBtnLabel: 'Review Inquiry →',
      smartRoute: '/inquiry'
    },
    {
      id: 3,
      referenceNo: 'LGM2026-REQ002',
      module: 'Registration',
      actionText: 'Upload Document & Verify Lab Assignment',
      dueDate: '02/12/2026',
      smartBtnLabel: 'Upload Document →',
      smartRoute: '/registration'
    }
  ];

  // 2. Test Results & Reports Repository
  repoSearchQuery = '';
  finishedReports: FinishedTestReport[] = [
    {
      reportNo: 'AGR/RF/2607/0424-0426',
      registrationNo: 'LGM2026-REQ001',
      companyName: 'RubberTech Manufacturing Sdn Bhd',
      laboratory: 'Agroanalytical',
      parameterSummary: 'Extractable Protein Content (ASTM D5712) & Powder Residue (ASTM D6124)',
      issuedDate: '01/12/2026',
      pdfFileName: 'MRB_COA_AGR_RF_2607_0424.pdf'
    },
    {
      reportNo: 'PRO/CP/2607/0390-0407',
      registrationNo: 'LGM2026-REQ003',
      companyName: 'Ansell SA',
      parameterSummary: 'Extractable Protein Content (Without Ageing) - EN455-3 (2015)',
      laboratory: 'Chemical & Latex Laboratory (CLL)',
      issuedDate: '29/11/2026',
      pdfFileName: 'MRB_Report_PRO_CP_2607_0390.pdf'
    },
    {
      reportNo: 'PTL/RF/2607/0310-0401',
      registrationNo: 'LGM2026-REQ008',
      companyName: 'Top Glove Medical Supplies',
      laboratory: 'Physical Testing Laboratory (PTL)',
      parameterSummary: 'Tensile Strength & Elongation at Break (ASTM D412)',
      issuedDate: '25/11/2026',
      pdfFileName: 'MRB_Report_PTL_RF_2607_0310.pdf'
    }
  ];

  // 3. Received Report / Certificate Amendment Request
  amendmentRequests: AmendmentRequestItem[] = [
    {
      requestId: 'AMD-2026-019',
      reportNo: 'AGR/RF/2607/0424-0426',
      companyName: 'RubberTech Manufacturing Sdn Bhd',
      customerEmail: 'mkh@rubbertech.com.my',
      submittedDate: '01/12/2026',
      customerReason: 'Please update batch number on certificate header from B2026-11A to B2026-11A-REV1 as per revised shipping manifest.',
      adminReviewNote: '',
      decisionStatus: 'Pending Review'
    },
    {
      requestId: 'AMD-2026-017',
      reportNo: 'PTL/RF/2607/0310-0401',
      companyName: 'Top Glove Medical Supplies',
      customerEmail: 'accounts@topglove-med.com.my',
      submittedDate: '28/11/2026',
      customerReason: 'Requesting modification of measured tensile value from 18.4 MPa to 21.0 MPa.',
      adminReviewNote: 'Laboratory raw instrument log verified accurate at 18.4 MPa; test result values cannot be altered without re-testing.',
      decisionStatus: 'Declined (Customer Notified)'
    }
  ];

  toastMessage = '';
  errorMessage = '';

  // Buang notifikasi sebaik sahaja Admin klik Acknowledge (SRS 6.5.1)
  acknowledgeNotification(id: number, refNo: string) {
    this.notifications = this.notifications.filter((n) => n.id !== id);
    this.showToast(`Action for ${refNo} acknowledged and removed from active notifications.`);
  }

  get filteredReports(): FinishedTestReport[] {
    const q = this.repoSearchQuery.trim().toLowerCase();
    if (!q) return this.finishedReports;
    return this.finishedReports.filter(
      (r) =>
        r.reportNo.toLowerCase().includes(q) ||
        r.companyName.toLowerCase().includes(q) ||
        r.laboratory.toLowerCase().includes(q)
    );
  }

  downloadReportPdf(rep: FinishedTestReport) {
    this.showToast(`Downloading official finished report PDF: ${rep.pdfFileName}`);
  }

  handleAmendmentDecision(req: AmendmentRequestItem, decision: 'ACCEPTED' | 'DECLINE') {
    this.errorMessage = '';

    if (decision === 'DECLINE' && !req.adminReviewNote.trim()) {
      this.errorMessage = `Please enter the Reason for Amendment Review before declining request ${req.requestId}.`;
      return;
    }

    if (decision === 'ACCEPTED') {
      req.decisionStatus = 'Accepted (Re-Assigned to Supervisor)';
      this.showToast(
        `Amendment ${req.requestId} ACCEPTED and re-assigned to Laboratory Supervisor for report revision.`
      );
    } else {
      req.decisionStatus = 'Declined (Customer Notified)';
      this.showToast(
        `Amendment ${req.requestId} DECLINED. Reason sent via email to customer (${req.customerEmail}).`
      );
    }
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    setTimeout(() => (this.toastMessage = ''), 7000);
  }
}