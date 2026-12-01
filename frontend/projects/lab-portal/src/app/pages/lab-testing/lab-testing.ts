import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface NewlyAssignedTask {
  selected: boolean;
  registrationNo: string;
  reportCertRefNo: string;
  typeOfTesting: string;
  testItemDescription: string;
  dateDistributed: string;
  assignmentDate: string;
  isExpressTerm: boolean;
}

interface ActiveAssignedTask {
  selected: boolean;
  registrationNo: string;
  reportCertRefNo: string;
  typeOfTesting: string;
  testItemDescription: string;
  dateDistributed: string;
  assignmentDate: string;
  isExpressTerm: boolean;
  startDate: string;
  completeDate: string;
  onHoldDate: string;
  serviceCancelled: boolean;
  remarks: string;
  attachmentName: string;
}

interface CompletedWorkTask {
  selected: boolean;
  registrationNo: string;
  reportCertRefNo: string;
  dateCompleted: string;
  assignmentDate: string;
  totalLeadTime: string;
  outcomeStatus: 'Completed' | 'Cancelled';
  updatedSynced: boolean;
  verifiedSubmitted: boolean;
}

@Component({
  selector: 'app-lab-testing',
  imports: [FormsModule],
  templateUrl: './lab-testing.html',
  styleUrl: './lab-testing.css'
})
export class LabTesting {
  // 1. Newly Service Assign Table (Status: 'Awaiting Testing Queue')
  newlyAssignedList: NewlyAssignedTask[] = [
    {
      selected: true,
      registrationNo: 'LGM2026-REQ004',
      reportCertRefNo: 'PTL/RF/2607/0511-0426',
      typeOfTesting: 'Mooney Viscosity ML (1+4) 100°C (ISO 289-1)',
      testItemDescription: 'SMR 20 Standard Malaysian Rubber Bale Sample (2.5 kg)',
      dateDistributed: '01/12/2026',
      assignmentDate: '01/12/2026',
      isExpressTerm: false
    },
    {
      selected: false,
      registrationNo: 'LGM2026-REQ007',
      reportCertRefNo: 'AGR/RF/2607/0612-0426',
      typeOfTesting: 'Powder-Free Residue Test (ASTM D6124)',
      testItemDescription: 'Surgical Latex Gloves Sterile Size 7.5 - 10 pairs',
      dateDistributed: '01/12/2026',
      assignmentDate: '01/12/2026',
      isExpressTerm: true
    }
  ];

  // 2. Active Service Assigned Table (Status: 'Testing in Progress')
  activeAssignedList: ActiveAssignedTask[] = [
    {
      selected: true,
      registrationNo: 'LGM2026-REQ001',
      reportCertRefNo: 'AGR/RF/2607/0424-0426',
      typeOfTesting: 'Extractable Protein Content (ASTM D5712)',
      testItemDescription: 'Nitrile Examination Gloves (Powder-Free, Blue, Size M) - 8 pcs',
      dateDistributed: '30/11/2026',
      assignmentDate: '30/11/2026',
      isExpressTerm: true,
      startDate: '2026-11-30',
      completeDate: '2026-12-01',
      onHoldDate: '',
      serviceCancelled: false,
      remarks: 'Lowry colorimetric calibration curve R² = 0.9992; duplicate run completed within RSD < 2%.',
      attachmentName: 'Raw_Spectrophotometer_Log_0424.xlsx'
    }
  ];

  // 3. Completed Assignment Table
  completedList: CompletedWorkTask[] = [
    {
      selected: true,
      registrationNo: 'LGM2026-REQ002',
      reportCertRefNo: 'PTL/RF/2607/0488-0426',
      dateCompleted: '01/12/2026',
      assignmentDate: '28/11/2026',
      totalLeadTime: '3 Working Days',
      outcomeStatus: 'Completed',
      updatedSynced: true,
      verifiedSubmitted: false
    }
  ];

  toastMessage = '';
  errorMessage = '';

  // Action Button: Accepted (Pindah dari Newly Assign -> Active Service Assigned)
  acceptNewlyAssigned() {
    this.errorMessage = '';
    const picked = this.newlyAssignedList.filter((t) => t.selected);
    if (picked.length === 0) {
      this.errorMessage = 'Please check at least one row in Newly Service Assign before clicking Accepted.';
      return;
    }

    picked.forEach((item) => {
      this.activeAssignedList.unshift({
        selected: true,
        registrationNo: item.registrationNo,
        reportCertRefNo: item.reportCertRefNo,
        typeOfTesting: item.typeOfTesting,
        testItemDescription: item.testItemDescription,
        dateDistributed: item.dateDistributed,
        assignmentDate: item.assignmentDate,
        isExpressTerm: item.isExpressTerm,
        startDate: new Date().toISOString().split('T')[0],
        completeDate: '',
        onHoldDate: '',
        serviceCancelled: false,
        remarks: '',
        attachmentName: ''
      });
    });

    this.newlyAssignedList = this.newlyAssignedList.filter((t) => !t.selected);
    this.showToast(`${picked.length} task(s) accepted. Status updated to 'Testing in Progress'.`);
  }

  get selectedActiveTask(): ActiveAssignedTask | undefined {
    return this.activeAssignedList.find((t) => t.selected) || this.activeAssignedList[0];
  }

  onWorkFileAttach(event: Event, task: ActiveAssignedTask) {
    const inp = event.target as HTMLInputElement;
    if (inp.files && inp.files.length > 0) {
      task.attachmentName = inp.files[0].name;
    }
  }

  // Pindah tugasan aktif ke Completed Assignment Table apabila lengkap atau dibatalkan
  moveActiveToCompleted(task: ActiveAssignedTask) {
    this.errorMessage = '';
    if (!task.serviceCancelled && (!task.startDate || !task.completeDate)) {
      this.errorMessage = 'Please enter both Testing/Services Start Date and Complete Date, or check Service Cancelled.';
      return;
    }

    if ((task.onHoldDate || task.serviceCancelled) && !task.remarks.trim()) {
      this.errorMessage = 'Please provide Reason/Remarks for On-Hold or Cancelled service.';
      return;
    }

    this.completedList.unshift({
      selected: true,
      registrationNo: task.registrationNo,
      reportCertRefNo: task.reportCertRefNo,
      dateCompleted: task.completeDate || new Date().toLocaleDateString('en-GB'),
      assignmentDate: task.assignmentDate,
      totalLeadTime: task.serviceCancelled ? 'N/A (Cancelled)' : '2 Working Days',
      outcomeStatus: task.serviceCancelled ? 'Cancelled' : 'Completed',
      updatedSynced: false,
      verifiedSubmitted: false
    });

    this.activeAssignedList = this.activeAssignedList.filter((t) => t.reportCertRefNo !== task.reportCertRefNo);
    this.showToast(`Task ${task.reportCertRefNo} moved to Completed Assignment Table.`);
  }

  // Action Button: Update (Finalize sample receipt, activation & status sync)
  updateCompletedRow() {
    this.errorMessage = '';
    const selectedRows = this.completedList.filter((c) => c.selected);
    if (selectedRows.length === 0) {
      this.errorMessage = 'Please select at least one row in Completed Assignment Table before clicking Update.';
      return;
    }

    selectedRows.forEach((r) => (r.updatedSynced = true));
    this.showToast(`Updated & synchronized ${selectedRows.length} completed record(s). 'Verified and Submit' is now enabled.`);
  }

  get canVerifyAndSubmit(): boolean {
    const selectedRows = this.completedList.filter((c) => c.selected);
    return selectedRows.length > 0 && selectedRows.every((r) => r.updatedSynced && !r.verifiedSubmitted);
  }

  // Action Button: Verified and Submit
  verifyAndSubmitCompleted() {
    const selectedRows = this.completedList.filter((c) => c.selected && c.updatedSynced);
    selectedRows.forEach((r) => (r.verifiedSubmitted = true));
    this.showToast(
      `Verified and Submitted ${selectedRows.length} item(s) to Supervisor/Manager Report/Certificate module.`
    );
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    setTimeout(() => (this.toastMessage = ''), 7000);
  }
}