import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

export type LabLifecycleStage =
  | 'Request Received'
  | 'Awaiting Payment'
  | 'Test Item Received'
  | 'Awaiting Testing Queue'
  | 'Testing in Progress'
  | 'Report Issued'
  | 'Cancel';

interface LabTestStatusItem {
  testItemRefNo: string;
  customerRef: string;
  poLetterDate: string;
  laboratory: string;
  currentStatus: LabLifecycleStage;
  lastUpdated: string;
  reportNo?: string;
  scopeSummary: string;
}

@Component({
  selector: 'app-lab-status',
  imports: [FormsModule],
  templateUrl: './lab-status.html',
  styleUrl: './lab-status.css'
})
export class LabStatus {
  readonly stages: LabLifecycleStage[] = [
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

  records: LabTestStatusItem[] = [
    {
      testItemRefNo: 'AGR/RF/2607/0424-0426',
      customerRef: 'PO-2026-8841',
      poLetterDate: '30/11/2026',
      laboratory: 'Agroanalytical',
      currentStatus: 'Report Issued',
      lastUpdated: '01/12/2026, 11:20 AM',
      reportNo: 'AGR/RF/2607/0424-0426',
      scopeSummary: 'Extractable Protein Content (ASTM D5712)'
    },
    {
      testItemRefNo: 'PTL/RF/2607/0488-0426',
      customerRef: 'PO-2026-8859',
      poLetterDate: '28/11/2026',
      laboratory: 'Physical Testing Laboratory (PTL)',
      currentStatus: 'Testing in Progress',
      lastUpdated: '01/12/2026, 10:45 AM',
      scopeSummary: 'Tensile Strength & Elongation at Break (ASTM D412)'
    },
    {
      testItemRefNo: 'PTL/RF/2607/0511-0426',
      customerRef: 'PO-2026-8890',
      poLetterDate: '01/12/2026',
      laboratory: 'Physical Testing Laboratory (PTL)',
      currentStatus: 'Awaiting Testing Queue',
      lastUpdated: '01/12/2026, 09:15 AM',
      scopeSummary: 'Mooney Viscosity ML (1+4) 100°C (ISO 289-1)'
    },
    {
      testItemRefNo: 'CLL/RF/2607/0390-0407',
      customerRef: 'PO-2026-8872',
      poLetterDate: '28/11/2026',
      laboratory: 'Chemical & Latex Laboratory (CLL)',
      currentStatus: 'Awaiting Payment',
      lastUpdated: '30/11/2026, 04:20 PM',
      scopeSummary: 'Total Solids Content (ISO 124)'
    }
  ];

  activeRecord: LabTestStatusItem = this.records[1];
  viewingReport: LabTestStatusItem | null = null;

  get filteredRecords(): LabTestStatusItem[] {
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

  getBadgeClass(status: LabLifecycleStage): string {
    switch (status) {
      case 'Awaiting Payment': return 'badge-yellow';
      case 'Testing in Progress': return 'badge-blue';
      case 'Report Issued': return 'badge-green';
      case 'Cancel': return 'badge-red';
      default: return 'badge-indigo';
    }
  }
}