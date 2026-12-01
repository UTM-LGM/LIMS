import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

export type AdminLifecycleStage =
  | 'Request Received'
  | 'Awaiting Payment'
  | 'Test Item Received'
  | 'Awaiting Testing Queue'
  | 'Testing in Progress'
  | 'Report Issued'
  | 'Cancel';

interface AdminStatusRecord {
  testItemRefNo: string;
  customerRef: string;
  poLetterDate: string;
  laboratory: string;
  currentStatus: AdminLifecycleStage;
  lastUpdated: string;
  reportNo?: string;
  parameterSummary: string;
}

@Component({
  selector: 'app-admin-status',
  imports: [FormsModule],
  templateUrl: './admin-status.html',
  styleUrl: './admin-status.css'
})
export class AdminStatus {
  readonly stages: AdminLifecycleStage[] = [
    'Request Received',
    'Awaiting Payment',
    'Test Item Received',
    'Awaiting Testing Queue',
    'Testing in Progress',
    'Report Issued',
    'Cancel'
  ];

  regSearch = '';
  customerRefSearch = '';
  selectedStageFilter = 'All';
  selectedLabFilter = 'All';
  lastSyncTime = new Date().toLocaleString('en-GB');
  isRefreshing = false;

  records: AdminStatusRecord[] = [
    {
      testItemRefNo: 'LGM2026-REQ001',
      customerRef: 'PO-2026-8841',
      poLetterDate: '30/11/2026',
      laboratory: 'Agroanalytical',
      currentStatus: 'Report Issued',
      lastUpdated: '01/12/2026, 10:15 AM',
      reportNo: 'AGR/RF/2607/0424-0426',
      parameterSummary: 'Extractable Protein Content (ASTM D5712)'
    },
    {
      testItemRefNo: 'LGM2026-REQ002',
      customerRef: 'PO-2026-8859',
      poLetterDate: '29/11/2026',
      laboratory: 'Physical Testing Laboratory (PTL)',
      currentStatus: 'Testing in Progress',
      lastUpdated: '01/12/2026, 09:40 AM',
      parameterSummary: 'Tensile Strength & Elongation at Break (ASTM D412)'
    },
    {
      testItemRefNo: 'LGM2026-REQ003',
      customerRef: 'PO-2026-8872',
      poLetterDate: '28/11/2026',
      laboratory: 'Chemical & Latex Laboratory (CLL)',
      currentStatus: 'Awaiting Payment',
      lastUpdated: '30/11/2026, 04:20 PM',
      parameterSummary: 'Total Solids Content (ISO 124)'
    },
    {
      testItemRefNo: 'LGM2026-REQ004',
      customerRef: 'PO-2026-8890',
      poLetterDate: '27/11/2026',
      laboratory: 'Physical Testing Laboratory (PTL)',
      currentStatus: 'Awaiting Testing Queue',
      lastUpdated: '30/11/2026, 02:10 PM',
      parameterSummary: 'Mooney Viscosity ML (1+4) 100°C (ISO 289-1)'
    },
    {
      testItemRefNo: 'LGM2026-REQ009',
      customerRef: 'PO-2026-8920',
      poLetterDate: '26/11/2026',
      laboratory: 'Metrology & Calibration Laboratory (MCL)',
      currentStatus: 'Cancel',
      lastUpdated: '29/11/2026, 11:00 AM',
      parameterSummary: 'Cancelled by applicant prior to sample arrival'
    }
  ];

  activeRecord: AdminStatusRecord = this.records[1];
  viewingReport: AdminStatusRecord | null = null;

  get filteredRecords(): AdminStatusRecord[] {
    const qReg = this.regSearch.trim().toLowerCase();
    const qRef = this.customerRefSearch.trim().toLowerCase();

    return this.records.filter((r) => {
      const mStage = this.selectedStageFilter === 'All' || r.currentStatus === this.selectedStageFilter;
      const mLab = this.selectedLabFilter === 'All' || r.laboratory === this.selectedLabFilter;
      const mReg = !qReg || r.testItemRefNo.toLowerCase().includes(qReg);
      const mRef = !qRef || r.customerRef.toLowerCase().includes(qRef);
      return mStage && mLab && mReg && mRef;
    });
  }

  get activeStepIndex(): number {
    return this.stages.indexOf(this.activeRecord.currentStatus);
  }

  searchRecords() {
    const found = this.filteredRecords[0];
    if (found) {
      this.activeRecord = found;
    }
  }

  refreshLive() {
    this.isRefreshing = true;
    setTimeout(() => {
      this.lastSyncTime = new Date().toLocaleString('en-GB');
      this.isRefreshing = false;
    }, 300);
  }

  getBadgeClass(status: AdminLifecycleStage): string {
    switch (status) {
      case 'Awaiting Payment': return 'badge-yellow';
      case 'Testing in Progress': return 'badge-blue';
      case 'Report Issued': return 'badge-green';
      case 'Cancel': return 'badge-red';
      default: return 'badge-indigo';
    }
  }
}