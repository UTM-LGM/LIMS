import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface CompletedReportItem {
  selected: boolean;
  registrationNo: string;
  reportCertRefNo: string;
  dateCompleted: string;
  serviceAssignmentDate: string;
  totalLeadTime: string;
  operatorName: string;
  requisitionDocName: string;
  selectedTemplate: string;
  uploadedFiles: string[];
  generatedDraftReady: boolean;
  supervisorUpdated: boolean;
  digitalSignatureApplied: boolean;
  onHoldOrRejectionReason: string;
  holdAcceptedBySignatory: boolean;
  finalSubmitted: boolean;
}

@Component({
  selector: 'app-lab-report-certificate',
  imports: [FormsModule],
  templateUrl: './lab-report-certificate.html',
  styleUrl: './lab-report-certificate.css'
})
export class LabReportCertificate {
  reportTemplates = [
    'Test Report — Chemical & Protein Analysis (ISO/IEC 17025)',
    'Certificate of Analysis (COA) — Glove Quality & Residue',
    'Test Report — Physical & Polymer Properties',
    'Certificate of Calibration — Metrology Laboratory'
  ];

  items: CompletedReportItem[] = [
    {
      selected: true,
      registrationNo: 'LGM2026-REQ001',
      reportCertRefNo: 'AGR/RF/2607/0424-0426',
      dateCompleted: '01/12/2026',
      serviceAssignmentDate: '30/11/2026',
      totalLeadTime: '1 Working Day',
      operatorName: 'Pn. Nurul Aina binti Zulkifli',
      requisitionDocName: 'Requisition_PO8841_RawData.pdf',
      selectedTemplate: 'Test Report — Chemical & Protein Analysis (ISO/IEC 17025)',
      uploadedFiles: ['Draft_Test_Report_0424.pdf'],
      generatedDraftReady: true,
      supervisorUpdated: false,
      digitalSignatureApplied: false,
      onHoldOrRejectionReason: '',
      holdAcceptedBySignatory: false,
      finalSubmitted: false
    },
    {
      selected: false,
      registrationNo: 'LGM2026-REQ002',
      reportCertRefNo: 'PTL/RF/2607/0488-0426',
      dateCompleted: '01/12/2026',
      serviceAssignmentDate: '28/11/2026',
      totalLeadTime: '3 Working Days',
      operatorName: 'En. Ahmad Faizal bin Roslan',
      requisitionDocName: 'Requisition_PO8859_Tensile.pdf',
      selectedTemplate: 'Test Report — Physical & Polymer Properties',
      uploadedFiles: [],
      generatedDraftReady: false,
      supervisorUpdated: false,
      digitalSignatureApplied: false,
      onHoldOrRejectionReason: 'Sample specimen thickness variance exceeded ASTM D412 tolerance; requesting re-test hold.',
      holdAcceptedBySignatory: false,
      finalSubmitted: false
    }
  ];

  showRequisitionModal = false;
  showReportPreviewModal = false;
  toastMessage = '';
  errorMessage = '';

  get activeItem(): CompletedReportItem {
    return this.items.find((i) => i.selected) || this.items[0];
  }

  selectRow(row: CompletedReportItem) {
    this.items.forEach((i) => (i.selected = false));
    row.selected = true;
    this.errorMessage = '';
  }

  // Supervisor Task: Add / Delete File Attachment
  onAddManualReportFile(event: Event) {
    const inp = event.target as HTMLInputElement;
    if (inp.files && inp.files.length > 0) {
      this.activeItem.uploadedFiles.push(inp.files[0].name);
    }
  }

  deleteUploadedFile(index: number) {
    this.activeItem.uploadedFiles.splice(index, 1);
  }

  // Supervisor Task: Generate Report Field
  generateSystemReport() {
    this.activeItem.generatedDraftReady = true;
    this.showToast(
      `System retrieved test data for ${this.activeItem.reportCertRefNo} using template "${this.activeItem.selectedTemplate}".`
    );
  }

  // Supervisor Task: Update
  supervisorUpdateReport() {
    this.errorMessage = '';
    if (this.activeItem.uploadedFiles.length === 0 && !this.activeItem.generatedDraftReady) {
      this.errorMessage = 'Please upload a report file or click Generate Report before clicking Update.';
      return;
    }
    this.activeItem.supervisorUpdated = true;
    this.showToast(`Supervisor reporting task completed and updated for ${this.activeItem.reportCertRefNo}.`);
  }

  // Signatory/Manager Task: Verified Completed Report -> Input Digital Signature
  applyDigitalSignature() {
    this.errorMessage = '';
    if (!this.activeItem.supervisorUpdated) {
      this.errorMessage = 'Supervisor must complete and click Update on the report before Signatory verification.';
      return;
    }
    this.activeItem.digitalSignatureApplied = true;
    this.showToast(
      `Digital Signature applied to ${this.activeItem.reportCertRefNo} by Authorized Signatory / Laboratory Manager.`
    );
  }

  // On-Hold / Rejection Request: Accepted Button
  acceptHoldOrRejection() {
    this.activeItem.holdAcceptedBySignatory = true;
    this.showToast(`On-Hold / Rejection request accepted for ${this.activeItem.reportCertRefNo}.`);
  }

  // Re-Assign (Reverse reporting process)
  reAssignToSupervisor() {
    this.activeItem.supervisorUpdated = false;
    this.activeItem.digitalSignatureApplied = false;
    this.showToast(`Reporting process reversed and re-assigned back to Supervisor for ${this.activeItem.reportCertRefNo}.`);
  }

  // Update confirmation
  signatoryUpdateSync() {
    this.showToast(`Action confirmed and status synchronized for ${this.activeItem.reportCertRefNo}.`);
  }

  get canFinalSubmit(): boolean {
    const it = this.activeItem;
    return !it.finalSubmitted && (it.digitalSignatureApplied || it.holdAcceptedBySignatory);
  }

  // Final Submit -> Status 'Report Issued' & auto-notify Customer/Admin
  finalSubmitReport() {
    this.activeItem.finalSubmitted = true;
    this.showToast(
      `FINAL SUBMITTED: Status changed to 'Report Issued'. Official report and notification automatically sent to Customer and Admin.`
    );
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    setTimeout(() => (this.toastMessage = ''), 8000);
  }
}