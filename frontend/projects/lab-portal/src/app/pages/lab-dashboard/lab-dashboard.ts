import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

interface SignatoryNotification {
  id: number;
  referenceNo: string;
  module: string;
  actionRequired: string;
  smartLabel: string;
  smartRoute: string;
}

interface FinishedLabReport {
  reportNo: string;
  companyName: string;
  laboratory: string;
  testType: string;
  issuedDate: string;
  pdfName: string;
}

interface TatMonitorRow {
  refNo: string;
  laboratory: string;
  operator: string;
  testType: string;
  elapsedDays: number;
  targetDays: number;
  isDelayed: boolean;
}

interface CompetencyAnalyticsRow {
  laboratory: string;
  operator: string;
  testType: string;
  samplesProcessed: number;
  avgTatDays: number;
  efficiencyPct: number;
  competencyRating: string;
}

@Component({
  selector: 'app-lab-dashboard',
  imports: [FormsModule, RouterLink],
  templateUrl: './lab-dashboard.html',
  styleUrl: './lab-dashboard.css'
})
export class LabDashboard {
  // 1. Signatory / Manager Notification Table
  notifications: SignatoryNotification[] = [
    {
      id: 1,
      referenceNo: 'GSB/P/001',
      module: 'Reporting',
      actionRequired: 'Verify Report',
      smartLabel: 'Verify & Sign Report →',
      smartRoute: '/report-certificate'
    },
    {
      id: 2,
      referenceNo: 'PTL/RF/2607/0488-0426',
      module: 'Reporting',
      actionRequired: 'Review On-Hold / Re-Test Request',
      smartLabel: 'Open Reporting →',
      smartRoute: '/report-certificate'
    }
  ];

  // 2. Test Results & Reports Repository
  finishedReports: FinishedLabReport[] = [
    {
      reportNo: 'AGR/RF/2607/0424-0426',
      companyName: 'RubberTech Manufacturing Sdn Bhd',
      laboratory: 'Agroanalytical',
      testType: 'Extractable Protein Content (ASTM D5712)',
      issuedDate: '01/12/2026',
      pdfName: 'Signed_Report_AGR_RF_2607_0424.pdf'
    },
    {
      reportNo: 'PRO/CP/2607/0390-0407',
      companyName: 'Ansell SA',
      laboratory: 'Chemical & Latex Laboratory (CLL)',
      testType: 'Extractable Protein Content (EN455-3)',
      issuedDate: '29/11/2026',
      pdfName: 'Signed_Report_PRO_CP_2607_0390.pdf'
    }
  ];

  // 3. Manager Dashboard: Turnaround Time (TAT) Monitoring & Alert
  tatRecords: TatMonitorRow[] = [
    {
      refNo: 'AGR/RF/2607/0424-0426',
      laboratory: 'Agroanalytical',
      operator: 'Pn. Nurul Aina',
      testType: 'Extractable Protein Content',
      elapsedDays: 2,
      targetDays: 5,
      isDelayed: false
    },
    {
      refNo: 'PTL/RF/2607/0488-0426',
      laboratory: 'Physical Testing Laboratory (PTL)',
      operator: 'En. Ahmad Faizal',
      testType: 'Tensile Strength & Elongation',
      elapsedDays: 6,
      targetDays: 5,
      isDelayed: true
    },
    {
      refNo: 'CLL/RF/2607/0390-0407',
      laboratory: 'Chemical & Latex Laboratory (CLL)',
      operator: 'Cik Siti Sarah',
      testType: 'Total Solids Content',
      elapsedDays: 7,
      targetDays: 5,
      isDelayed: true
    }
  ];

  // 4. Data Analytics Filters (Date Range, Laboratory, Operator, Test Type)
  dateFrom = '2026-11-01';
  dateTo = '2026-12-01';
  filterLab = 'All';
  filterOperator = 'All';
  filterTestType = 'All';

  analyticsData: CompetencyAnalyticsRow[] = [
    {
      laboratory: 'Agroanalytical',
      operator: 'Pn. Nurul Aina',
      testType: 'Extractable Protein Content',
      samplesProcessed: 64,
      avgTatDays: 2.8,
      efficiencyPct: 96,
      competencyRating: 'Certified Senior Analyst (100%)'
    },
    {
      laboratory: 'Physical Testing Laboratory (PTL)',
      operator: 'En. Ahmad Faizal',
      testType: 'Tensile Strength & Elongation',
      samplesProcessed: 52,
      avgTatDays: 4.1,
      efficiencyPct: 89,
      competencyRating: 'Competent Technologist (95%)'
    },
    {
      laboratory: 'Chemical & Latex Laboratory (CLL)',
      operator: 'Cik Siti Sarah',
      testType: 'Total Solids Content',
      samplesProcessed: 41,
      avgTatDays: 3.4,
      efficiencyPct: 92,
      competencyRating: 'Certified Senior Analyst (100%)'
    }
  ];

  toastMessage = '';

  acknowledgeNotification(id: number, refNo: string) {
    this.notifications = this.notifications.filter((n) => n.id !== id);
    this.showToast(`Notification ${refNo} acknowledged and cleared.`);
  }

  downloadPdf(rep: FinishedLabReport) {
    this.showToast(`Downloading signed PDF report: ${rep.pdfName}`);
  }

  get delayedSamplesCount(): number {
    return this.tatRecords.filter((t) => t.isDelayed).length;
  }

  get filteredAnalytics(): CompetencyAnalyticsRow[] {
    return this.analyticsData.filter((row) => {
      const mLab = this.filterLab === 'All' || row.laboratory === this.filterLab;
      const mOp = this.filterOperator === 'All' || row.operator === this.filterOperator;
      const mTest = this.filterTestType === 'All' || row.testType === this.filterTestType;
      return mLab && mOp && mTest;
    });
  }

  get totalSamplesVolume(): number {
    return this.filteredAnalytics.reduce((sum, r) => sum + r.samplesProcessed, 0);
  }

  get averageEfficiency(): number {
    if (this.filteredAnalytics.length === 0) return 0;
    const sum = this.filteredAnalytics.reduce((acc, r) => acc + r.efficiencyPct, 0);
    return Math.round(sum / this.filteredAnalytics.length);
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    setTimeout(() => (this.toastMessage = ''), 6500);
  }
}