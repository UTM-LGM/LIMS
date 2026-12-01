import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface LabIncomingRequest {
  registrationNo: string;
  reportCertRefNo: string;
  typeOfTesting: string;
  testItemDescription: string;
  dateDistributed: string;
  isExpressTerm: boolean;
  sampleArrivedReady: boolean;
  reviewDecision: 'Accept' | 'Reject' | '';
  remarks: string;
  reviewFinalized: boolean;
  assignedOperatorId: string;
  submittedToOperator: boolean;
}

interface CompetentOperator {
  id: string;
  name: string;
  competencyScope: string;
  availabilityStatus: 'Available' | 'On Leave (e-Cuti)' | 'Outstation Claim (eKlaim)';
  isAvailable: boolean;
}

@Component({
  selector: 'app-lab-service-request',
  imports: [FormsModule],
  templateUrl: './lab-service-request.html',
  styleUrl: './lab-service-request.css'
})
export class LabServiceRequest {
  requests: LabIncomingRequest[] = [
    {
      registrationNo: 'LGM2026-REQ001',
      reportCertRefNo: 'AGR/RF/2607/0424-0426',
      typeOfTesting: 'Extractable Protein Content (ASTM D5712)',
      testItemDescription: 'Nitrile Examination Gloves (Powder-Free, Blue, Size M) - 8 pcs [Marking: B2026-11A]',
      dateDistributed: '01/12/2026',
      isExpressTerm: true,
      sampleArrivedReady: true,
      reviewDecision: '',
      remarks: '',
      reviewFinalized: false,
      assignedOperatorId: '',
      submittedToOperator: false
    },
    {
      registrationNo: 'LGM2026-REQ004',
      reportCertRefNo: 'PTL/RF/2607/0511-0426',
      typeOfTesting: 'Mooney Viscosity ML (1+4) 100°C (ISO 289-1)',
      testItemDescription: 'SMR 20 Standard Malaysian Rubber Bale Sample (2.5 kg) [Marking: SMR20-LOT88]',
      dateDistributed: '01/12/2026',
      isExpressTerm: false,
      sampleArrivedReady: true,
      reviewDecision: '',
      remarks: '',
      reviewFinalized: false,
      assignedOperatorId: '',
      submittedToOperator: false
    }
  ];

  selectedRequest: LabIncomingRequest = this.requests[0];

  // Senarai operator kompeten yang disegerakkan dengan e-Cuti & eKlaim (SRS 7.1.1)
  competentOperators: CompetentOperator[] = [
    {
      id: 'OP-101',
      name: 'Pn. Nurul Aina binti Zulkifli (Chemist)',
      competencyScope: 'Chemical / Protein & Residue Analysis',
      availabilityStatus: 'Available',
      isAvailable: true
    },
    {
      id: 'OP-104',
      name: 'En. Ahmad Faizal bin Roslan (Lab Technologist)',
      competencyScope: 'Physical & Polymer Testing',
      availabilityStatus: 'Available',
      isAvailable: true
    },
    {
      id: 'OP-108',
      name: 'Cik Siti Sarah binti Mansor (Senior Analyst)',
      competencyScope: 'Chemical / Protein & Residue Analysis',
      availabilityStatus: 'On Leave (e-Cuti)',
      isAvailable: false
    },
    {
      id: 'OP-112',
      name: 'En. Hafizuddin bin Omar (Lab Officer)',
      competencyScope: 'Calibration & Physical Testing',
      availabilityStatus: 'Outstation Claim (eKlaim)',
      isAvailable: false
    }
  ];

  toastMessage = '';
  errorMessage = '';

  selectRequest(req: LabIncomingRequest) {
    this.selectedRequest = req;
    this.errorMessage = '';
  }

  get readySampleAlertsCount(): number {
    return this.requests.filter((r) => r.sampleArrivedReady && !r.submittedToOperator).length;
  }

  // Action Button: Update (Finalize Secondary Laboratory Review)
  finalizeReview() {
    this.errorMessage = '';

    if (!this.selectedRequest.reviewDecision) {
      this.errorMessage = 'Please select either Accept or Reject checkbox before clicking Update.';
      return;
    }

    if (this.selectedRequest.reviewDecision === 'Reject' && !this.selectedRequest.remarks.trim()) {
      this.errorMessage = 'Please enter Reason for Rejection / Decline Justification in the Remarks field.';
      return;
    }

    this.selectedRequest.reviewFinalized = true;

    if (this.selectedRequest.reviewDecision === 'Reject') {
      this.selectedRequest.assignedOperatorId = '';
      this.selectedRequest.submittedToOperator = false;
      this.showToast(
        `Request ${this.selectedRequest.registrationNo} marked as REJECTED by Supervisor. Remarks logged and Admin notified.`
      );
    } else {
      this.showToast(
        `Secondary laboratory review ACCEPTED for ${this.selectedRequest.registrationNo}. You may now assign a competent operator below.`
      );
    }
  }

  // Action Button: Submit (Assign Competent Operator)
  submitOperatorAssignment() {
    this.errorMessage = '';

    if (!this.selectedRequest.reviewFinalized || this.selectedRequest.reviewDecision !== 'Accept') {
      this.errorMessage = 'Please Accept and click Update on the laboratory review before assigning an operator.';
      return;
    }

    if (!this.selectedRequest.assignedOperatorId) {
      this.errorMessage = 'Please select an available competent operator from the dropdown list.';
      return;
    }

    const op = this.competentOperators.find((o) => o.id === this.selectedRequest.assignedOperatorId);
    if (op && !op.isAvailable) {
      this.errorMessage = `Selected personnel (${op.name}) is currently unavailable (${op.availabilityStatus}).`;
      return;
    }

    this.selectedRequest.submittedToOperator = true;
    this.showToast(
      `Task ${this.selectedRequest.reportCertRefNo} assigned to ${op?.name} and moved to Testing/Calibration/Works module.`
    );
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    setTimeout(() => (this.toastMessage = ''), 7000);
  }
}