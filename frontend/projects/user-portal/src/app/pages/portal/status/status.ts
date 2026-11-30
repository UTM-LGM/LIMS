import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

export type LifecycleStage =
  | 'Request Received'
  | 'Awaiting Payment'
  | 'Test Item Received'
  | 'Awaiting Testing Queue'
  | 'Testing in Progress'
  | 'Report Issued';

interface TestStatusRecord {
  testItemRefNo: string;
  customerRef: string;
  sampleType: string;
  parameterSummary: string;
  currentStatus: LifecycleStage;
  lastUpdated: string;
  reportNo?: string;
}

@Component({
  selector: 'app-status',
  imports: [FormsModule],
  templateUrl: './status.html',
  styleUrl: './status.css'
})
export class Status {
  readonly workflowStages: LifecycleStage[] = [
    'Request Received',
    'Awaiting Payment',
    'Test Item Received',
    'Awaiting Testing Queue',
    'Testing in Progress',
    'Report Issued'
  ];

  registrationSearch = '';
  selectedStageFilter: string = 'All';
  lastSyncTime = this.formatTimestamp(new Date());
  isRefreshing = false;

  records: TestStatusRecord[] = [
    {
      testItemRefNo: 'LGM2026-REQ001',
      customerRef: 'PO-2026-8841',
      sampleType: 'Glove',
      parameterSummary: 'Extractable Protein (ASTM D5712), Powder Content (ASTM D6124)',
      currentStatus: 'Report Issued',
      lastUpdated: '30/11/2026, 04:15 PM',
      reportNo: 'TR-GTACR-2026-0891'
    },
    {
      testItemRefNo: 'LGM2026-REQ002',
      customerRef: 'PO-2026-8859',
      sampleType: 'Glove',
      parameterSummary: 'Tensile Strength & Elongation at Break (ASTM D412)',
      currentStatus: 'Testing in Progress',
      lastUpdated: '30/11/2026, 02:40 PM'
    },
    {
      testItemRefNo: 'LGM2026-REQ003',
      customerRef: 'PO-2026-8872',
      sampleType: 'Natural Rubber Latex',
      parameterSummary: 'Total Solids Content (ISO 124), Dry Rubber Content (ISO 126)',
      currentStatus: 'Awaiting Payment',
      lastUpdated: '30/11/2026, 11:20 AM'
    },
    {
      testItemRefNo: 'LGM2026-REQ004',
      customerRef: 'PO-2026-8890',
      sampleType: 'Standard Malaysian Rubber (SMR)',
      parameterSummary: 'Mooney Viscosity ML (1+4) 100°C (ISO 289-1)',
      currentStatus: 'Awaiting Testing Queue',
      lastUpdated: '29/11/2026, 05:05 PM'
    },
    {
      testItemRefNo: 'LGM2026-REQ005',
      customerRef: 'PO-2026-8901',
      sampleType: 'Glove',
      parameterSummary: 'Watertightness / Freedom from Holes (ASTM D5151)',
      currentStatus: 'Test Item Received',
      lastUpdated: '29/11/2026, 09:30 AM'
    },
    {
      testItemRefNo: 'LGM2026-REQ006',
      customerRef: 'PO-2026-8914',
      sampleType: 'Rubber Compound',
      parameterSummary: 'Chemical Permeation Resistance (ASTM F739)',
      currentStatus: 'Request Received',
      lastUpdated: '28/11/2026, 03:50 PM'
    }
  ];

  // Rekod aktif yang sedang dipaparkan pada Horizontal Progress Stepper
  activeTrackedRecord: TestStatusRecord = this.records[1]; // Lalai: Testing in Progress

  // Modal Completed Report Viewer
  viewingReportRecord: TestStatusRecord | null = null;

  get filteredRecords(): TestStatusRecord[] {
    const query = this.registrationSearch.trim().toLowerCase();
    return this.records.filter((rec) => {
      const matchStage =
        this.selectedStageFilter === 'All' || rec.currentStatus === this.selectedStageFilter;
      const matchQuery =
        !query ||
        rec.testItemRefNo.toLowerCase().includes(query) ||
        rec.customerRef.toLowerCase().includes(query);
      return matchStage && matchQuery;
    });
  }

  get activeStepIndex(): number {
    return this.workflowStages.indexOf(this.activeTrackedRecord.currentStatus);
  }

  searchByRegistration() {
    const q = this.registrationSearch.trim().toLowerCase();
    if (!q) return;
    const found = this.records.find(
      (r) => r.testItemRefNo.toLowerCase().includes(q) || r.customerRef.toLowerCase().includes(q)
    );
    if (found) {
      this.activeTrackedRecord = found;
    }
  }

  selectRecordForTracker(rec: TestStatusRecord) {
    this.activeTrackedRecord = rec;
  }

  setStageFilter(stage: string) {
    this.selectedStageFilter = stage;
  }

  refreshLiveStatus() {
    this.isRefreshing = true;
    setTimeout(() => {
      this.lastSyncTime = this.formatTimestamp(new Date());
      this.isRefreshing = false;
    }, 350);
  }

  openReportViewer(rec: TestStatusRecord, event: Event) {
    event.stopPropagation();
    if (rec.currentStatus !== 'Report Issued') return;
    this.viewingReportRecord = rec;
  }

  closeReportViewer() {
    this.viewingReportRecord = null;
  }

  printCertificate() {
    window.print();
  }

  getBadgeClass(status: LifecycleStage): string {
    switch (status) {
      case 'Awaiting Payment':
        return 'badge-yellow';
      case 'Testing in Progress':
        return 'badge-blue';
      case 'Report Issued':
        return 'badge-green';
      case 'Test Item Received':
      case 'Awaiting Testing Queue':
        return 'badge-indigo';
      default:
        return 'badge-gray';
    }
  }

  private formatTimestamp(date: Date): string {
    return date.toLocaleString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  }
}